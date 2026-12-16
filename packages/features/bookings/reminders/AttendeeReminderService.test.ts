import type { CalendarEvent, Person } from "@calcom/types/Calendar";
import type { TFunction } from "i18next";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AttendeeReminderRepository, BookingForReminder } from "./AttendeeReminderRepository";
import { AttendeeReminderService } from "./AttendeeReminderService";

const now = new Date("2026-12-19T14:05:00Z");

const person = (email: string, id = 1) => ({
  id,
  name: email.split("@")[0],
  email,
  timeZone: "Europe/Paris",
});

function booking(overrides: Record<string, unknown> = {}, eventTypeOverrides: Record<string, unknown> = {}) {
  return {
    id: 1,
    uid: "uid-1",
    title: "Rendez-vous de suivi",
    description: null,
    startTime: new Date("2026-12-20T14:00:00Z"),
    endTime: new Date("2026-12-20T14:30:00Z"),
    createdAt: new Date("2026-12-10T09:00:00Z"),
    location: "integrations:daily",
    metadata: null,
    userPrimaryEmail: null,
    iCalUID: "ical",
    user: { name: "Hôte", email: "host@nt.test", timeZone: "Europe/Paris" },
    attendees: [person("client@mairie.test")],
    seatsReferences: [],
    attendeeReminders: [],
    eventType: {
      title: "Suivi",
      metadata: { attendeeReminder: { enabled: true, hoursBefore: 24 } },
      seatsPerTimeSlot: null,
      seatsShowAttendees: null,
      hideOrganizerEmail: false,
      customReplyToEmail: null,
      disableCancelling: false,
      disableRescheduling: false,
      team: null,
      users: [],
      hosts: [],
      ...eventTypeOverrides,
    },
    ...overrides,
  } as unknown as BookingForReminder;
}

describe("AttendeeReminderService", () => {
  const claimed = new Set<string>();
  const send = vi.fn<(calEvent: CalendarEvent, attendee: Person) => Promise<void>>();
  let candidates: BookingForReminder[];
  let stillScheduled: boolean;

  const repository = {
    findCandidates: async () => candidates,
    isStillScheduled: async () => stillScheduled,
    claim: async ({ bookingId, attendeeEmail, hoursBefore }) => {
      const key = `${bookingId}:${attendeeEmail}:${hoursBefore}`;
      if (claimed.has(key)) return false;
      claimed.add(key);
      return true;
    },
    release: async ({ bookingId, attendeeEmail, hoursBefore }) => {
      claimed.delete(`${bookingId}:${attendeeEmail}:${hoursBefore}`);
    },
  } as AttendeeReminderRepository;

  const getTranslation = vi.fn(async () => ((key: string) => key) as unknown as TFunction);
  const service = new AttendeeReminderService({ repository, getTranslation, sendReminderEmail: send });
  const recipients = () => send.mock.calls.map(([, attendee]) => attendee.email);

  beforeEach(() => {
    claimed.clear();
    send.mockReset().mockResolvedValue(undefined);
    getTranslation.mockClear();
    stillScheduled = true;
  });

  it("sends the reminder once, in French", async () => {
    candidates = [booking()];
    expect(await service.sendDueReminders(now)).toEqual({ sent: 1, failed: 0 });
    expect(await service.sendDueReminders(now)).toEqual({ sent: 0, failed: 0 });
    expect(recipients()).toEqual(["client@mairie.test"]);
    expect(getTranslation).toHaveBeenCalledWith("fr", "common");
    expect(send.mock.calls[0][1].language.locale).toBe("fr");
  });

  it.each([
    ["the setting is absent", {}],
    ["there is no metadata", null],
    ["the setting is off", { attendeeReminder: { enabled: false, hoursBefore: 24 } }],
  ])("sends nothing when %s", async (_label, metadata) => {
    candidates = [booking({}, { metadata })];
    expect(await service.sendDueReminders(now)).toEqual({ sent: 0, failed: 0 });
    expect(send).not.toHaveBeenCalled();
  });

  it("sends nothing when the booking was cancelled or moved in the meantime", async () => {
    candidates = [booking()];
    stillScheduled = false;
    expect(await service.sendDueReminders(now)).toEqual({ sent: 0, failed: 0 });
    expect(send).not.toHaveBeenCalled();
  });

  it("reminds every attendee but not the hosts of a team event", async () => {
    candidates = [
      booking(
        {
          attendees: [
            person("client@mairie.test", 1),
            person("cohost@nt.test", 2),
            person("guest@mairie.test", 3),
          ],
        },
        {
          team: { id: 5, name: "Équipe" },
          hosts: [{ user: person("cohost@nt.test") }, { user: person("host@nt.test") }],
        }
      ),
    ];
    expect(await service.sendDueReminders(now)).toEqual({ sent: 2, failed: 0 });
    expect(recipients()).toEqual(["client@mairie.test", "guest@mairie.test"]);
    expect(send.mock.calls[0][0].team?.members.map(({ email }) => email)).toEqual(["cohost@nt.test"]);
  });

  it("retries on the next run after a delivery failure, without emailing the others again", async () => {
    candidates = [booking({ attendees: [person("a@mairie.test", 1), person("b@mairie.test", 2)] })];
    send.mockRejectedValueOnce(new Error("535 Authentication failed"));
    expect(await service.sendDueReminders(now)).toEqual({ sent: 1, failed: 1 });
    expect(await service.sendDueReminders(now)).toEqual({ sent: 1, failed: 0 });
    expect(recipients()).toEqual(["a@mairie.test", "b@mairie.test", "a@mairie.test"]);
  });

  it("sends each configured reminder once", async () => {
    const metadata = { attendeeReminder: { enabled: true, hoursBefore: 24, additionalHoursBefore: [1] } };
    candidates = [booking({}, { metadata })];
    const oneHourBefore = new Date("2026-12-20T13:05:00Z");
    for (const date of [now, now, oneHourBefore, oneHourBefore]) await service.sendDueReminders(date);
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("skips the reminders already recorded for this delay only", async () => {
    const attendeeReminders = [{ attendeeEmail: "client@mairie.test", hoursBefore: 48 }];
    candidates = [booking({ attendeeReminders })];
    expect(await service.sendDueReminders(now)).toEqual({ sent: 1, failed: 0 });
  });

  it("uses the generated video link and the seat reference of the attendee", async () => {
    candidates = [
      booking({
        metadata: { videoCallUrl: "https://meet.test/abc" },
        attendees: [person("client@mairie.test", 9)],
        seatsReferences: [{ attendeeId: 9, referenceUid: "seat-9" }],
      }),
    ];
    await service.sendDueReminders(now);
    expect(send.mock.calls[0][0]).toMatchObject({
      location: "https://meet.test/abc",
      attendeeSeatId: "seat-9",
    });
  });
});
