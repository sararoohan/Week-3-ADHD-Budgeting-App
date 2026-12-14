import { describe, it, expect } from "vitest";
import { dashboardHeadline } from "./headline";
import type { SafeToSpendResult } from "@/domain/money";

function result(overrides: Partial<SafeToSpendResult> = {}): SafeToSpendResult {
  return {
    openingBalanceCents: 0,
    availableNowCents: 0,
    safeToSpendCents: 0,
    nextPayday: "2026-06-30",
    billsDueBeforePaydayCents: 0,
    billsSetAside: [],
    netSpendingCents: 0,
    moneyInArrivedCents: 0,
    ...overrides,
  };
}

describe("dashboardHeadline", () => {
  it("shows a safe amount when safe-to-spend is positive", () => {
    expect(dashboardHeadline(result({ safeToSpendCents: 30_000 }))).toEqual({
      kind: "safe",
      amountCents: 30_000,
      nextPayday: "2026-06-30",
    });
  });

  it("shows zero as a safe amount (not 'over')", () => {
    expect(dashboardHeadline(result({ safeToSpendCents: 0 })).kind).toBe("safe");
  });

  it("shows how much over when negative — a positive figure, never a shaming minus or $0", () => {
    expect(dashboardHeadline(result({ safeToSpendCents: -4_500 }))).toEqual({
      kind: "over",
      overByCents: 4_500,
      nextPayday: "2026-06-30",
    });
  });

  it("asks for income when there is no payday window", () => {
    expect(dashboardHeadline(result({ nextPayday: null }))).toEqual({ kind: "no-income" });
  });
});
