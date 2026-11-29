// UTC instant → the user's LOCAL calendar date (`YYYY-MM-DD`), at the data boundary.
//
// The pure money module is clock-free and time-zone-free (ADR-0027): it never calls
// `new Date()` and every date it sees is already the user's local calendar day. That
// conversion has to happen somewhere, and this is the somewhere — outside `src/domain`,
// at the server/data layer, right before `computeSafeToSpend` is called.
//
// This helper itself is PURE: it takes the instant as an argument, so it can be unit
// tested with fixed inputs. The single real `new Date()` for "now" lives in the loader
// (safe-to-spend.ts), the one place outside the domain module where reading the clock
// is allowed (ADR-0027). Honors the T-4.2.3 "far from UTC" case: a user near the
// international date line can be on a different calendar day than UTC, and
// available-now / "today" must follow THEIR day, not UTC's.

import type { CalendarDate } from "@/domain/money/types";

/**
 * Convert a point in time to the calendar date (`YYYY-MM-DD`) it falls on in `timeZone`.
 *
 * Uses `Intl.DateTimeFormat(...).formatToParts` — the platform's own IANA time-zone
 * database — rather than a date library or any `Date` getter, which would read the
 * server's zone instead of the user's.
 *
 * @param instant   the moment to convert (e.g. `new Date()` for "now").
 * @param timeZone  an IANA zone id from `profiles.time_zone` (e.g. "America/Los_Angeles").
 */
export function localCalendarDate(instant: Date, timeZone: string): CalendarDate {
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(instant);
  } catch {
    // Intl throws a RangeError for an unknown/invalid IANA zone id. Rethrow naming the
    // offending value so a bad profiles.time_zone is obvious at this boundary, instead of
    // a cryptic "Invalid time zone specified" deep in the stack (ADR-0022: fail loud, clearly).
    throw new Error(`localCalendarDate: invalid time zone "${timeZone}"`);
  }

  const get = (type: "year" | "month" | "day"): string => {
    const part = parts.find((p) => p.type === type);
    if (part === undefined) {
      // Should never happen for the options above; fail loud rather than return a
      // malformed date the module would later choke on (ADR-0022: never a wrong number).
      throw new Error(`localCalendarDate: missing "${type}" part for zone "${timeZone}"`);
    }
    return part.value;
  };

  // `2-digit`/`numeric` already zero-pad month and day; pad defensively so the output is
  // always a strict `YYYY-MM-DD` the money module's date parser accepts.
  const year = get("year").padStart(4, "0");
  const month = get("month").padStart(2, "0");
  const day = get("day").padStart(2, "0");
  return `${year}-${month}-${day}`;
}
