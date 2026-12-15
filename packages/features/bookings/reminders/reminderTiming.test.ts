import { describe, expect, it } from "vitest";
import { isReminderDue } from "./reminderTiming";

const startTime = new Date("2026-12-20T14:00:00Z");
const createdAt = new Date("2026-12-10T09:00:00Z");
const due = (now: string, overrides = {}) =>
  isReminderDue({ startTime, createdAt, hoursBefore: 24, now: new Date(now), ...overrides });

describe("isReminderDue", () => {
  it("is due from the configured delay", () => {
    expect(due("2026-12-19T13:59:59Z")).toBe(false);
    expect(due("2026-12-19T14:00:00Z")).toBe(true);
  });

  it("is still sent after a short outage, but not once half of the delay has passed", () => {
    expect(due("2026-12-20T01:59:00Z")).toBe(true);
    expect(due("2026-12-20T02:00:00Z")).toBe(false);
  });

  it("is skipped when the booking was made after the reminder time", () => {
    expect(due("2026-12-19T15:00:00Z", { createdAt: new Date("2026-12-19T14:30:00Z") })).toBe(false);
  });

  it("is never due once the booking has started", () => {
    expect(due("2026-12-20T14:00:00Z")).toBe(false);
  });

  it("works with a one hour delay", () => {
    expect(due("2026-12-20T12:59:00Z", { hoursBefore: 1 })).toBe(false);
    expect(due("2026-12-20T13:05:00Z", { hoursBefore: 1 })).toBe(true);
    expect(due("2026-12-20T13:35:00Z", { hoursBefore: 1 })).toBe(false);
  });
});
