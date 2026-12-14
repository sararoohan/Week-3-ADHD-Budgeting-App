// Presentation-layer date formatting.
//
// A CalendarDate is a plain `YYYY-MM-DD` string in the user's local calendar (the money module
// never carries a time zone — ADR-0027). To show it we must NOT let the viewer's time zone shift
// it: `new Date("2026-12-26")` parses as UTC midnight, which in a negative-offset zone would read
// as Dec 25. So we build the date from its parts and format it in UTC — "2026-12-26" always reads
// as its own day, everywhere.

/** Format a `YYYY-MM-DD` calendar date as e.g. "Fri, Dec 26", with no time-zone shift. */
export function formatCalendarDateFriendly(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);
}

/**
 * True when `value` is a real calendar date in `YYYY-MM-DD` form — rejects non-strings, the wrong
 * shape, and impossible dates like "2026-13-40" or "2026-02-30". Use it to validate any date at
 * the data boundary before it reaches the money module, which trusts its CalendarDate inputs
 * (ADR-0027). Parsing at UTC midnight and comparing back avoids time-zone drift.
 */
export function isValidIsoDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}
