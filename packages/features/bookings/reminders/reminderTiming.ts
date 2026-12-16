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

/** All the delays configured for an event type, whatever their order. */
export function getConfiguredDelays(reminder: {
  hoursBefore: number;
  additionalHoursBefore?: number[];
}): number[] {
  return Array.from(new Set([reminder.hoursBefore, ...(reminder.additionalHoursBefore ?? [])]));
}

/**
 * The delay whose reminder has to be sent now, or null. Only the latest delay reached is considered: after
 * an outage, an attendee never receives an older reminder on top of the current one.
 */
export function getDueDelay({
  delays,
  startTime,
  createdAt,
  now,
}: {
  delays: number[];
  startTime: Date;
  createdAt: Date;
  now: Date;
}): number | null {
  const reached = delays.filter((hours) => now.getTime() >= startTime.getTime() - hours * HOUR_IN_MS);
  if (reached.length === 0) return null;

  const hoursBefore = Math.min(...reached);
  return isReminderDue({ startTime, createdAt, hoursBefore, now }) ? hoursBefore : null;
}
