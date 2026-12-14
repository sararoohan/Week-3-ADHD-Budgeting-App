import { describe, it, expect } from "vitest";
import { formatCalendarDateFriendly } from "./dates";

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
