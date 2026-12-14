// Pure validation for the add-a-purchase flow (FR-10a). No React, no database, no clock — so it
// is unit-testable (Vitest, node env) and runs unchanged on the server action, which is the real
// trust boundary (CLAUDE.md: "Server actions validate all input on the server"). Amounts are whole
// integer cents (ADR-0009); dates are `YYYY-MM-DD` calendar strings (ADR-0027). Category is out of
// scope for MVP #1 and tracked separately (FR-10b).

// Relative imports (not the "@/" alias): this module is unit-tested under Vitest, where "@/" is
// only resolved for `import type`, not for runtime value imports.
import { isValidAmountCents } from "../../domain/money";
import { isValidIsoDate } from "../../lib/dates";

/** A purchase note is a quick memory jog, never an essay — cap it so one row can't carry a wall
 *  of text (and the column can't be abused). */
export const MAX_NOTE_LEN = 280;

/** amount_cents is a Postgres int4; stay within it so a valid-looking amount can't overflow the
 *  column and fail with an unhelpful DB error. 2,147,483,647 cents ≈ $21.47M — far above any real
 *  single purchase, so the cap only ever catches a typo or a bad request. */
export const MAX_AMOUNT_CENTS = 2_147_483_647;

/** What the browser sends to add a purchase. */
export interface PurchaseDraft {
  amountCents: number;
  entryDate: string; // YYYY-MM-DD, the user's local calendar day
  note?: string | null; // optional; trimmed and collapsed to null when empty
}

/** A cleaned, ready-to-insert purchase. */
export interface ValidPurchase {
  amountCents: number;
  entryDate: string;
  note: string | null;
}

export type PurchaseValidation =
  | { ok: true; value: ValidPurchase }
  | { ok: false; error: string };

/**
 * Validate a purchase a user is trying to save. Returns a friendly, blame-free message on the
 * first problem (the caller shows it and keeps what they typed — FR-10a AC6), or the cleaned
 * value ready to insert. Only the amount is required; the date must be a real calendar date; the
 * note is optional and length-capped.
 */
export function validatePurchase(draft: unknown): PurchaseValidation {
  if (!draft || typeof draft !== "object") {
    return { ok: false, error: "Something went wrong reading the amount. Please try again." };
  }
  const { amountCents, entryDate, note } = draft as Partial<PurchaseDraft>;

  if (typeof amountCents !== "number" || !isValidAmountCents(amountCents)) {
    return { ok: false, error: "Please enter an amount greater than zero, like 12.50." };
  }
  if (amountCents > MAX_AMOUNT_CENTS) {
    return { ok: false, error: "That amount looks too large — please check it and try again." };
  }
  if (!isValidIsoDate(entryDate)) {
    return { ok: false, error: "Please pick a valid date for this purchase." };
  }

  let cleanNote: string | null = null;
  if (note !== undefined && note !== null) {
    if (typeof note !== "string") {
      return { ok: false, error: "That note doesn't look right. Please try again." };
    }
    const trimmed = note.trim();
    if (trimmed.length > MAX_NOTE_LEN) {
      return { ok: false, error: `Please keep the note under ${MAX_NOTE_LEN} characters.` };
    }
    cleanNote = trimmed === "" ? null : trimmed;
  }

  return { ok: true, value: { amountCents, entryDate, note: cleanNote } };
}
