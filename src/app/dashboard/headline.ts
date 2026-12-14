// Presentation logic for the dashboard's one headline — which calm state to show, derived purely
// from the money result. Kept as a pure function so it can be unit-tested without a browser.

import type { SafeToSpendResult } from "@/domain/money";

export type DashboardHeadline =
  | { kind: "safe"; amountCents: number; nextPayday: string }
  // `overByCents` is a POSITIVE amount — how far past the number the user is (FR-5: shown as
  // "$X over until payday", never a shaming red minus, and never a misleading $0).
  | { kind: "over"; overByCents: number; nextPayday: string }
  // No income schedule means no payday window, so there is no safe-to-spend number to show.
  // Not reachable through MVP setup (income is required) — handled defensively (FR-5 AC4).
  | { kind: "no-income" };

/** Decide the dashboard headline from the safe-to-spend result. */
export function dashboardHeadline(result: SafeToSpendResult): DashboardHeadline {
  if (result.nextPayday === null) {
    return { kind: "no-income" };
  }
  if (result.safeToSpendCents < 0) {
    return {
      kind: "over",
      overByCents: -result.safeToSpendCents,
      nextPayday: result.nextPayday,
    };
  }
  return {
    kind: "safe",
    amountCents: result.safeToSpendCents,
    nextPayday: result.nextPayday,
  };
}
