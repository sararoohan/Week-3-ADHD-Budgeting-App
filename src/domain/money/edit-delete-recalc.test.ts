// Safe-to-spend recalculates correctly when a spending entry is edited (FR-34) or deleted and
// then restored (FR-35). Editing/deleting is just a change to the stored spendingEntries, so these
// tests feed computeSafeToSpend the "before" and "after" entry sets and assert the money moves by
// exactly the right amount — the money-unit-test the two cards require in their Definition of Done.
//
// Relative imports (not "@/"): Vitest resolves "@/" only for `import type`, not runtime values.

import { describe, it, expect } from "vitest";
import { computeSafeToSpend } from "./safe-to-spend";
import type { SafeToSpendInput, SpendingEntryInput } from "./types";

/** A bare input with no bills, no deposits and no schedule — so safe-to-spend is simply
 *  opening balance − net spending, and these tests isolate the effect of editing/deleting. */
function baseInput(spendingEntries: SpendingEntryInput[], openingBalanceCents: number): SafeToSpendInput {
  return {
    openingBalanceCents,
    flexBufferCents: 0,
    deposits: [],
    spendingEntries,
    bills: [],
    billPayments: [],
    depositSchedule: null,
    asOfDate: "2026-01-20",
  };
}

const D = (cents: number) => cents; // tiny alias for readability in dollars→cents call sites

describe("FR-34: editing a spending entry recalculates safe-to-spend", () => {
  it("lowering a $50.00 purchase to $15.00 raises safe-to-spend from $250.00 to $285.00", () => {
    // BDD: GIVEN a $50 entry and safe-to-spend $250 WHEN I edit it to $15 THEN it shows $285.
    const before = baseInput(
      [{ id: "e1", amountCents: D(5000), entryDate: "2026-01-15", type: "purchase" }],
      D(30000),
    );
    expect(computeSafeToSpend(before).safeToSpendCents).toBe(D(25000)); // $250.00

    // Edit overwrites the same entry's amount in place (ADR-0019).
    const after = baseInput(
      [{ id: "e1", amountCents: D(1500), entryDate: "2026-01-15", type: "purchase" }],
      D(30000),
    );
    expect(computeSafeToSpend(after).safeToSpendCents).toBe(D(28500)); // $285.00
  });

  it("changing an entry's date to the future drops it from available-now until that day", () => {
    // A purchase dated after asOfDate isn't counted yet, so safe-to-spend rises by its amount.
    const onDate = baseInput(
      [{ id: "e1", amountCents: D(4000), entryDate: "2026-01-10", type: "purchase" }],
      D(20000),
    );
    expect(computeSafeToSpend(onDate).safeToSpendCents).toBe(D(16000)); // $160.00

    const futureDate = baseInput(
      [{ id: "e1", amountCents: D(4000), entryDate: "2026-02-10", type: "purchase" }],
      D(20000),
    );
    expect(computeSafeToSpend(futureDate).safeToSpendCents).toBe(D(20000)); // back to $200.00
  });
});

describe("FR-35: deleting then undoing a spending entry recalculates safe-to-spend", () => {
  it("deleting one of two $20.00 entries raises $200.00 to $220.00, and undo restores $200.00", () => {
    // BDD: GIVEN two $20 entries and safe-to-spend $200 WHEN I delete one THEN it shows $220;
    // WHEN I tap Undo THEN the entry is restored and it shows $200 again.
    const twoEntries: SpendingEntryInput[] = [
      { id: "e1", amountCents: D(2000), entryDate: "2026-01-15", type: "purchase" },
      { id: "e2", amountCents: D(2000), entryDate: "2026-01-15", type: "purchase" },
    ];
    expect(computeSafeToSpend(baseInput(twoEntries, D(24000))).safeToSpendCents).toBe(D(20000)); // $200

    // Delete e2 (hard delete — the row is simply gone from the set).
    const afterDelete = baseInput([twoEntries[0]], D(24000));
    expect(computeSafeToSpend(afterDelete).safeToSpendCents).toBe(D(22000)); // $220.00

    // Undo re-inserts the exact entry (same id/amount/date — ADR-0019), restoring the number.
    const afterUndo = baseInput(twoEntries, D(24000));
    expect(computeSafeToSpend(afterUndo).safeToSpendCents).toBe(D(20000)); // $200.00
  });
});
