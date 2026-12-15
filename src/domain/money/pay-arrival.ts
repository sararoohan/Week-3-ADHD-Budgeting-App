// The pure "waiting for pay" rule for FR-7 (ADR-0028). PURE: no React, no database, no clock —
// "today" is passed in as a calendar date (ADR-0027), amounts are whole integer cents (ADR-0009).
//
// It answers one question: is a scheduled payday waiting for its pay to be recorded, and if so,
// which payday and how much is expected? The dashboard uses the result as the single calm next
// step ("Did your pay arrive?"), and it naturally stops asking once the pay is recorded — because
// then a schedule-linked deposit exists and this returns null (no alert loop, FR-7 acceptance #3).

import type { CalendarDate, RecurringSchedule } from "./types";
import { mostRecentPaydayOnOrBefore, compareCalendarDates } from "./calendar";
import { isValidAmountCents } from "./safe-to-spend";

/** The one payday waiting on confirmation, with the amount to prefill. */
export interface PendingPayConfirmation {
  /** The scheduled payday we are asking about — on or before today. */
  paydayDate: CalendarDate;
  /** The schedule's expected amount, prefilled into the question (editable). */
  expectedAmountCents: number;
}

/**
 * Decide whether a payday is waiting for its pay to be recorded.
 *
 * Returns the payday and expected amount when the most recent scheduled payday on/before
 * `asOfDate` has NO schedule-linked deposit dated on or after it; returns null otherwise
 * (pay already recorded, no payday yet, or no income schedule).
 *
 * @param schedule                     the active recurring income schedule, or null.
 * @param expectedAmountCents          the schedule's expected amount (whole cents), or null.
 * @param scheduleLinkedDepositDates   deposit_date of every deposit linked to that schedule.
 *                                     Unlinked one-off deposits (a gift, a sale) are deliberately
 *                                     NOT here, so they can't silently dismiss the pay question.
 * @param asOfDate                     the user's local "today", YYYY-MM-DD.
 */
export function pendingPayConfirmation(
  schedule: RecurringSchedule | null,
  expectedAmountCents: number | null,
  scheduleLinkedDepositDates: CalendarDate[],
  asOfDate: CalendarDate,
): PendingPayConfirmation | null {
  const payday = mostRecentPaydayOnOrBefore(schedule, asOfDate);
  if (payday === null) return null;

  // Defensive: without a valid expected amount there is nothing to prefill (a schedule always has
  // one in practice — amount_cents is NOT NULL with CHECK > 0 — so this guards only bad data).
  if (expectedAmountCents === null || !isValidAmountCents(expectedAmountCents)) return null;

  // "Arrived" = a deposit linked to this schedule, dated on or after the payday (this period's pay).
  const arrived = scheduleLinkedDepositDates.some(
    (depositDate) => compareCalendarDates(depositDate, payday) >= 0,
  );
  if (arrived) return null;

  return { paydayDate: payday, expectedAmountCents };
}
