// Pure validation for confirming pay arrived (FR-7). No React, no database, no clock — so it is
// unit-testable (Vitest) and runs unchanged on the server action, the real trust boundary
// (CLAUDE.md: "Server actions validate all input on the server", TA-5). The browser sends only the
// confirmed amount; the payday itself is recomputed on the server from the schedule, never trusted
// from the browser. Amounts are whole integer cents (ADR-0009).

// Relative imports (not the "@/" alias): this module is unit-tested under Vitest, where "@/" is
// only resolved for `import type`, not for runtime value imports. Same pattern as ./add-purchase.
import { isValidAmountCents } from "../../domain/money";

/** amount_cents is a Postgres int4; stay within it so a valid-looking amount can't overflow the
 *  column and fail with an unhelpful DB error (same cap as a purchase). */
export const MAX_AMOUNT_CENTS = 2_147_483_647;

/** What the browser sends to confirm pay arrived — just the amount (expected, or an edited value). */
export interface ConfirmPayDraft {
  amountCents: number;
}

/** A cleaned, ready-to-record confirmed amount. */
export interface ValidConfirmedAmount {
  amountCents: number;
}

export type ConfirmPayValidation =
  | { ok: true; value: ValidConfirmedAmount }
  | { ok: false; error: string };

/**
 * Validate the amount a user confirms for their pay. Returns a friendly, blame-free message on the
 * first problem (the caller shows it and keeps what they typed — "nothing lost"), or the cleaned
 * value ready to insert. The amount must be a whole number of cents above zero and within the int4
 * column.
 */
export function validateConfirmedAmount(draft: unknown): ConfirmPayValidation {
  if (!draft || typeof draft !== "object") {
    return { ok: false, error: "Something went wrong reading the amount. Please try again." };
  }
  const { amountCents } = draft as Partial<ConfirmPayDraft>;

  if (typeof amountCents !== "number" || !isValidAmountCents(amountCents)) {
    return { ok: false, error: "Please enter an amount greater than zero, like 1,200.00." };
  }
  if (amountCents > MAX_AMOUNT_CENTS) {
    return { ok: false, error: "That amount looks too large — please check it and try again." };
  }

  return { ok: true, value: { amountCents } };
}
