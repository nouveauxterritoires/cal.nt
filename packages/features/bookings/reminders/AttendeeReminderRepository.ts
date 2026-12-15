import type { PrismaClient } from "@calcom/prisma";
import { Prisma } from "@calcom/prisma/client";
import { BookingStatus } from "@calcom/prisma/enums";

const bookingForReminderSelect = {
  id: true,
  uid: true,
  title: true,
  description: true,
  startTime: true,
  endTime: true,
  createdAt: true,
  location: true,
  metadata: true,
  userPrimaryEmail: true,
  iCalUID: true,
  user: { select: { name: true, email: true, timeZone: true } },
  attendees: { select: { id: true, name: true, email: true, timeZone: true }, orderBy: { id: "asc" } },
  seatsReferences: { select: { attendeeId: true, referenceUid: true } },
  attendeeReminders: { select: { attendeeEmail: true } },
  eventType: {
    select: {
      title: true,
      metadata: true,
      seatsPerTimeSlot: true,
      seatsShowAttendees: true,
      hideOrganizerEmail: true,
      customReplyToEmail: true,
      disableCancelling: true,
      disableRescheduling: true,
      team: { select: { id: true, name: true } },
      users: { select: { name: true, email: true, timeZone: true } },
      hosts: { select: { user: { select: { name: true, email: true, timeZone: true } } } },
    },
  },
} satisfies Prisma.BookingSelect;

export type BookingForReminder = Prisma.BookingGetPayload<{ select: typeof bookingForReminderSelect }>;

export class AttendeeReminderRepository {
  constructor(private readonly prismaClient: PrismaClient) {}

  /** Accepted bookings starting in the window whose event type has the reminder switched on right now. */
  async findCandidates({ after, before }: { after: Date; before: Date }): Promise<BookingForReminder[]> {
    return this.prismaClient.booking.findMany({
      where: {
        status: BookingStatus.ACCEPTED,
        startTime: { gt: after, lte: before },
        eventType: { metadata: { path: ["attendeeReminder", "enabled"], equals: true } },
      },
      select: bookingForReminderSelect,
      orderBy: { startTime: "asc" },
    });
  }

  /** Re-read just before sending: the booking may have been cancelled or moved since it was listed. */
  async isStillScheduled({ bookingId, startTime }: { bookingId: number; startTime: Date }): Promise<boolean> {
    const booking = await this.prismaClient.booking.findFirst({
      where: { id: bookingId, status: BookingStatus.ACCEPTED, startTime },
      select: { id: true },
    });
    return !!booking;
  }

  /** Reserves the send. Returns false when another run already sent, or is sending, this reminder. */
  async claim(data: { bookingId: number; attendeeEmail: string; hoursBefore: number }): Promise<boolean> {
    try {
      await this.prismaClient.attendeeReminder.create({ data, select: { id: true } });
      return true;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return false;
      throw error;
    }
  }

  /** Gives the reservation back after a delivery failure so that the next run retries. */
  async release({ bookingId, attendeeEmail }: { bookingId: number; attendeeEmail: string }): Promise<void> {
    await this.prismaClient.attendeeReminder.deleteMany({ where: { bookingId, attendeeEmail } });
  }
}
