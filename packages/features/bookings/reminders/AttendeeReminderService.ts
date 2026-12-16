import process from "node:process";
import { WEBAPP_URL } from "@calcom/lib/constants";
import isSmsCalEmail from "@calcom/lib/isSmsCalEmail";
import logger from "@calcom/lib/logger";
import { safeStringify } from "@calcom/lib/safeStringify";
import { bookingMetadataSchema, EventTypeMetaDataSchema } from "@calcom/prisma/zod-utils";
import type { CalendarEvent, Person } from "@calcom/types/Calendar";
import type { TFunction } from "i18next";
import type { AttendeeReminderRepository, BookingForReminder } from "./AttendeeReminderRepository";
import { getConfiguredDelays, getDueDelay, MAX_REMINDER_HOURS } from "./reminderTiming";

const log = logger.getSubLogger({ prefix: ["[AttendeeReminderService]"] });

/**
 * Attendee.locale mirrors the browser of the person who booked, which is often "en" for French-speaking
 * users. Reminders are therefore always written in one language.
 */
const REMINDER_LOCALE = process.env.ATTENDEE_REMINDER_LOCALE || "fr";

type Dependencies = {
  repository: AttendeeReminderRepository;
  getTranslation: (locale: string, namespace: string) => Promise<TFunction>;
  sendReminderEmail: (calEvent: CalendarEvent, attendee: Person) => Promise<unknown>;
};

export type ReminderRunResult = { sent: number; failed: number };

export class AttendeeReminderService {
  constructor(private readonly deps: Dependencies) {}

  async sendDueReminders(now: Date = new Date()): Promise<ReminderRunResult> {
    const result: ReminderRunResult = { sent: 0, failed: 0 };
    const bookings = await this.deps.repository.findCandidates({
      after: now,
      before: new Date(now.getTime() + MAX_REMINDER_HOURS * 60 * 60 * 1000),
    });
    if (bookings.length === 0) return result;

    const translate = await this.deps.getTranslation(REMINDER_LOCALE, "common");

    for (const booking of bookings) {
      const reminder = EventTypeMetaDataSchema.safeParse(booking.eventType?.metadata).data?.attendeeReminder;
      if (!reminder?.enabled) continue;

      const { startTime, createdAt } = booking;
      const hoursBefore = getDueDelay({ delays: getConfiguredDelays(reminder), startTime, createdAt, now });
      if (hoursBefore === null) continue;

      const { attendees, calEvent } = this.buildCalendarEvent(booking, translate);
      const alreadySent = new Set(
        booking.attendeeReminders
          .filter((sent) => sent.hoursBefore === hoursBefore)
          .map(({ attendeeEmail }) => attendeeEmail)
      );

      for (const attendee of attendees) {
        if (alreadySent.has(attendee.email) || isSmsCalEmail(attendee.email)) continue;
        const outcome = await this.sendOne({ booking, calEvent, attendee, hoursBefore });
        if (outcome) result[outcome] += 1;
      }
    }

    return result;
  }

  private async sendOne({
    booking,
    calEvent,
    attendee,
    hoursBefore,
  }: {
    booking: BookingForReminder;
    calEvent: CalendarEvent;
    attendee: Person & { seatReferenceUid?: string };
    hoursBefore: number;
  }): Promise<"sent" | "failed" | null> {
    const { repository, sendReminderEmail } = this.deps;
    const key = { bookingId: booking.id, attendeeEmail: attendee.email, hoursBefore };

    if (!(await repository.isStillScheduled({ bookingId: booking.id, startTime: booking.startTime })))
      return null;
    if (!(await repository.claim(key))) return null;

    try {
      await sendReminderEmail({ ...calEvent, attendeeSeatId: attendee.seatReferenceUid }, attendee);
      return "sent";
    } catch (error) {
      log.error(`Reminder not delivered for booking ${booking.id}, it will be retried`, safeStringify(error));
      await repository.release(key);
      return "failed";
    }
  }

  private buildCalendarEvent(booking: BookingForReminder, translate: TFunction) {
    const { eventType, user } = booking;
    const language = { translate, locale: REMINDER_LOCALE };
    const organizerEmail = booking.userPrimaryEmail ?? user?.email ?? "";

    // On team events the other hosts are stored as attendees of the booking: they are not reminded.
    const hosts = [...(eventType?.hosts.map((host) => host.user) ?? []), ...(eventType?.users ?? [])];
    const hostEmails = new Set([organizerEmail, user?.email, ...hosts.map((host) => host.email)]);
    const toPerson = (person: BookingForReminder["attendees"][number]) => ({
      name: person.name,
      email: person.email,
      timeZone: person.timeZone,
      language,
    });

    const attendees = booking.attendees
      .filter((attendee) => !hostEmails.has(attendee.email))
      .map((attendee) => ({
        ...toPerson(attendee),
        seatReferenceUid:
          booking.seatsReferences.find(({ attendeeId }) => attendeeId === attendee.id)?.referenceUid ??
          undefined,
      }));
    const teamMembers = booking.attendees
      .filter((attendee) => hostEmails.has(attendee.email) && attendee.email !== organizerEmail)
      .map(toPerson);

    const videoCallUrl = bookingMetadataSchema.safeParse(booking.metadata).data?.videoCallUrl;

    const calEvent: CalendarEvent = {
      type: eventType?.title ?? booking.title,
      title: booking.title,
      description: booking.description,
      startTime: booking.startTime.toISOString(),
      endTime: booking.endTime.toISOString(),
      organizer: {
        name: user?.name || organizerEmail,
        email: organizerEmail,
        timeZone: user?.timeZone ?? "Europe/Paris",
        language,
      },
      attendees,
      ...(eventType?.team && {
        team: { id: eventType.team.id, name: eventType.team.name, members: teamMembers },
      }),
      uid: booking.uid,
      iCalUID: booking.iCalUID,
      bookerUrl: WEBAPP_URL,
      location: videoCallUrl || booking.location,
      hideOrganizerEmail: eventType?.hideOrganizerEmail,
      customReplyToEmail: eventType?.customReplyToEmail,
      seatsPerTimeSlot: eventType?.seatsPerTimeSlot,
      seatsShowAttendees: eventType?.seatsShowAttendees,
      disableCancelling: eventType?.disableCancelling ?? false,
      disableRescheduling: eventType?.disableRescheduling ?? false,
    };

    return { attendees, calEvent };
  }
}
