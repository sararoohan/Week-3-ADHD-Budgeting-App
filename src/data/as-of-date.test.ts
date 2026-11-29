import { describe, it, expect } from "vitest";
import { localCalendarDate } from "./as-of-date";

// The point of this boundary (ADR-0027): the user's "today" is their LOCAL calendar day,
// not UTC's. The cases below are the T-4.2.3 "far from UTC" case — one UTC instant lands
// on different calendar dates depending on the zone, in BOTH directions.
describe("localCalendarDate", () => {
  it("returns the UTC date for a UTC-zoned user", () => {
    expect(localCalendarDate(new Date("2026-11-26T12:00:00Z"), "UTC")).toBe("2026-11-26");
  });

  it("uses the user's zone, not UTC: a far-east zone can already be the NEXT day", () => {
    // Noon UTC on the 26th is 02:00 on the 27th in Kiritimati (UTC+14).
    const instant = new Date("2026-11-26T12:00:00Z");
    expect(localCalendarDate(instant, "Pacific/Kiritimati")).toBe("2026-11-27");
    // Same instant, a west-of-UTC zone is still the 26th.
    expect(localCalendarDate(instant, "America/Los_Angeles")).toBe("2026-11-26");
  });

  it("uses the user's zone, not UTC: a far-west zone can still be the PREVIOUS day", () => {
    // 02:00 UTC on the 27th is 18:00 on the 26th in Los Angeles (UTC-8).
    const instant = new Date("2026-11-27T02:00:00Z");
    expect(localCalendarDate(instant, "America/Los_Angeles")).toBe("2026-11-26");
    expect(localCalendarDate(instant, "UTC")).toBe("2026-11-27");
    expect(localCalendarDate(instant, "Pacific/Kiritimati")).toBe("2026-11-27");
  });

  it("rolls the month and year over in the user's local day", () => {
    // 23:30 UTC on Dec 31 is already 13:30 on Jan 1 in Kiritimati (UTC+14).
    const instant = new Date("2026-12-31T23:30:00Z");
    expect(localCalendarDate(instant, "Pacific/Kiritimati")).toBe("2027-01-01");
    expect(localCalendarDate(instant, "America/Los_Angeles")).toBe("2026-12-31");
  });

  it("honors a daylight-saving offset, not a fixed one", () => {
    // Mid-July: LA is on PDT (UTC-7). 05:00 UTC is 22:00 the previous day locally.
    const instant = new Date("2026-07-15T05:00:00Z");
    expect(localCalendarDate(instant, "America/Los_Angeles")).toBe("2026-07-14");
  });

  it("always zero-pads to a strict YYYY-MM-DD", () => {
    const instant = new Date("2026-03-05T12:00:00Z");
    expect(localCalendarDate(instant, "UTC")).toBe("2026-03-05");
  });

  it("fails loud with a clear, boundary-labeled error on an invalid time zone", () => {
    const instant = new Date("2026-11-26T12:00:00Z");
    expect(() => localCalendarDate(instant, "Not/AZone")).toThrow(
      /invalid time zone "Not\/AZone"/,
    );
  });
});
