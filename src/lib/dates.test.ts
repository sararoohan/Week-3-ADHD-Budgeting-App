import { describe, it, expect } from "vitest";
import { formatCalendarDateFriendly, isValidIsoDate } from "./dates";

describe("formatCalendarDateFriendly", () => {
  it("does not shift the date backward (the classic UTC-parse bug)", () => {
    // Must read as Dec 26, never Dec 25, regardless of the host time zone.
    expect(formatCalendarDateFriendly("2026-12-26")).toContain("Dec 26");
  });

  it("keeps a new-year date as Jan 1, not Dec 31", () => {
    expect(formatCalendarDateFriendly("2027-01-01")).toContain("Jan 1");
  });

  it("includes a weekday and month for a readable label", () => {
    // Shape check (e.g. "Mon, Jun 15") without pinning the exact weekday string.
    expect(formatCalendarDateFriendly("2026-06-15")).toMatch(/^[A-Z][a-z]{2}, Jun 15$/);
  });
});

describe("isValidIsoDate", () => {
  it("accepts a real calendar date", () => {
    expect(isValidIsoDate("2026-12-14")).toBe(true);
    expect(isValidIsoDate("2027-01-01")).toBe(true);
  });

  it("rejects an impossible date", () => {
    expect(isValidIsoDate("2026-13-40")).toBe(false);
    expect(isValidIsoDate("2026-02-30")).toBe(false);
  });

  it("rejects the wrong shape or non-strings", () => {
    expect(isValidIsoDate("12/14/2026")).toBe(false);
    expect(isValidIsoDate("2026-6-1")).toBe(false);
    expect(isValidIsoDate("")).toBe(false);
    expect(isValidIsoDate(undefined)).toBe(false);
    expect(isValidIsoDate(20261214)).toBe(false);
  });
});
