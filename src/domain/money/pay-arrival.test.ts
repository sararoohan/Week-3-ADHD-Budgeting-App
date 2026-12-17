// Unit tests for the pure "waiting for pay" rule (FR-7, ADR-0028). These are the Definition-of-Done
// unit tests for the slice: expected pay is not counted until confirmed; a changed amount is counted
// as entered; only the most recent payday is surfaced (no catch-up); a one-off deposit after payday
// does not dismiss the question. No `new Date()` — every case states asOf explicitly (ADR-0027).

import { describe, it, expect } from "vitest";
import { pendingPayConfirmation } from "./pay-arrival";
import { computeSafeToSpend } from "./safe-to-spend";
import type { RecurringSchedule, SafeToSpendInput } from "./types";

const MONTHLY: RecurringSchedule = { frequency: "monthly", anchorDate: "2026-11-27" };
const EXPECTED = 120_000; // $1,200.00 — the BDD scenario's expected pay

describe("pendingPayConfirmation (FR-7 'waiting for pay')", () => {
  it("shows the payday as waiting, prefilled with the expected amount, when no pay is recorded", () => {
    // BDD: pay of $1,200.00 expected today (Nov 27), not yet confirmed → waiting, with the amount filled in.
    expect(pendingPayConfirmation(MONTHLY, EXPECTED, [], "2026-11-27")).toEqual({
      paydayDate: "2026-11-27",
      expectedAmountCents: EXPECTED,
    });
  });

  it("stops waiting once a schedule-linked deposit exists on/after the payday (confirmed)", () => {
    // A deposit dated on the payday itself satisfies it…
    expect(pendingPayConfirmation(MONTHLY, EXPECTED, ["2026-11-27"], "2026-11-28")).toBeNull();
    // …and so does one dated after it.
    expect(pendingPayConfirmation(MONTHLY, EXPECTED, ["2026-11-29"], "2026-11-30")).toBeNull();
  });

  it("stays waiting when the only linked deposit is from an earlier period", () => {
    // Last month's pay (Oct 27) does not satisfy this month's payday (Nov 27).
    expect(pendingPayConfirmation(MONTHLY, EXPECTED, ["2026-10-27"], "2026-11-27")).toEqual({
      paydayDate: "2026-11-27",
      expectedAmountCents: EXPECTED,
    });
  });

  it("does NOT dismiss the question for a one-off deposit after payday (gift/sale, not pay)", () => {
    // The rule is fed only SCHEDULE-LINKED deposit dates, so an unlinked gift is simply absent
    // here (the data layer filters by schedule_id) — the user is still asked about their pay.
    const scheduleLinkedDepositDates: string[] = []; // the gift is unlinked, so not in this list
    expect(
      pendingPayConfirmation(MONTHLY, EXPECTED, scheduleLinkedDepositDates, "2026-11-28"),
    ).toEqual({ paydayDate: "2026-11-27", expectedAmountCents: EXPECTED });
  });

  it("surfaces only the most recent payday — no multi-payday catch-up", () => {
    // Two monthly paydays have passed unconfirmed (Nov 27, Dec 27); on Dec 28 only Dec 27 is asked.
    expect(pendingPayConfirmation(MONTHLY, EXPECTED, [], "2026-12-28")).toEqual({
      paydayDate: "2026-12-27",
      expectedAmountCents: EXPECTED,
    });
  });

  it("returns null before the first payday — nothing is waiting yet", () => {
    expect(pendingPayConfirmation(MONTHLY, EXPECTED, [], "2026-11-10")).toBeNull();
  });

  it("returns null when there is no income schedule", () => {
    expect(pendingPayConfirmation(null, null, [], "2026-11-27")).toBeNull();
  });

  it("returns null defensively when the expected amount is missing or invalid", () => {
    expect(pendingPayConfirmation(MONTHLY, null, [], "2026-11-27")).toBeNull();
    expect(pendingPayConfirmation(MONTHLY, 0, [], "2026-11-27")).toBeNull();
    expect(pendingPayConfirmation(MONTHLY, -5, [], "2026-11-27")).toBeNull();
  });
});

// The DoD ties the rule to the money result: expected pay must not be counted until a deposit
// exists, and once confirmed the ENTERED amount is what counts (ADR-0020 source-blind path).
describe("expected pay is only counted once a deposit records it (FR-7 + ADR-0020)", () => {
  const base: Omit<SafeToSpendInput, "deposits"> = {
    openingBalanceCents: 50_000, // $500 on hand
    flexBufferCents: 0,
    spendingEntries: [],
    bills: [],
    billPayments: [],
    depositSchedule: MONTHLY,
    asOfDate: "2026-11-27",
  };

  it("does not count the expected pay while it is still waiting", () => {
    const result = computeSafeToSpend({ ...base, deposits: [] });
    expect(result.moneyInArrivedCents).toBe(0);
    expect(result.availableNowCents).toBe(50_000); // opening balance only — expected pay absent
  });

  it("counts the amount actually entered once confirmed (a smaller paycheck, $1,150)", () => {
    // BDD: user answers Yes with $1,150.00 → that is what counts, not the $1,200 expected.
    const entered = 115_000;
    const result = computeSafeToSpend({
      ...base,
      deposits: [{ amountCents: entered, depositDate: "2026-11-27" }],
    });
    expect(result.moneyInArrivedCents).toBe(entered);
    expect(result.availableNowCents).toBe(50_000 + entered);
  });
});
