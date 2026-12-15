const HOUR_IN_MS = 60 * 60 * 1000;

/** Longest delay accepted by the `attendeeReminder.hoursBefore` setting (7 days). */
export const MAX_REMINDER_HOURS = 168;

/**
 * A reminder is due once `hoursBefore` is reached. It is skipped when:
 * - the booking was made after that moment: the attendee has only just received the confirmation;
 * - more than half of the delay has gone by (outage, or setting switched on late): it would arrive too
 *   close to the booking to be useful.
 */
export function isReminderDue({
  startTime,
  createdAt,
  hoursBefore,
  now,
}: {
  startTime: Date;
  createdAt: Date;
  hoursBefore: number;
  now: Date;
}): boolean {
  const dueAt = startTime.getTime() - hoursBefore * HOUR_IN_MS;
  const tooLateAt = startTime.getTime() - (hoursBefore * HOUR_IN_MS) / 2;

  return createdAt.getTime() < dueAt && now.getTime() >= dueAt && now.getTime() < tooLateAt;
}
