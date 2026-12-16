import { describe, expect, it } from "vitest";
import { getConfiguredDelays, getDueDelay, isReminderDue } from "./reminderTiming";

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

describe("getDueDelay", () => {
  const delay = (now: string, overrides = {}) =>
    getDueDelay({ delays: [24, 1, 48], startTime, createdAt, now: new Date(now), ...overrides });

  it("returns each delay in turn", () => {
    expect(delay("2026-12-18T13:00:00Z")).toBe(null);
    expect(delay("2026-12-18T14:05:00Z")).toBe(48);
    expect(delay("2026-12-19T14:05:00Z")).toBe(24);
    expect(delay("2026-12-20T13:05:00Z")).toBe(1);
  });

  it("never falls back to an older reminder", () => {
    // 40 h before: the 72 h reminder is still within its own window, but the 48 h one has taken over.
    expect(delay("2026-12-18T22:00:00Z", { delays: [72, 48] })).toBe(48);
    // 40 min before, after an outage: too late for the 1 h reminder is 30 min, so it is still sent, alone.
    expect(delay("2026-12-20T13:20:00Z")).toBe(1);
  });

  it("only keeps the reminders that are still ahead of a late booking", () => {
    const late = { createdAt: new Date("2026-12-20T09:00:00Z") };
    expect(delay("2026-12-20T09:05:00Z", late)).toBe(null);
    expect(delay("2026-12-20T13:05:00Z", late)).toBe(1);
  });
});

describe("getConfiguredDelays", () => {
  it("reads a single reminder, several reminders, and ignores duplicates", () => {
    expect(getConfiguredDelays({ hoursBefore: 24 })).toEqual([24]);
    expect(getConfiguredDelays({ hoursBefore: 24, additionalHoursBefore: [1, 24] })).toEqual([24, 1]);
  });
});
