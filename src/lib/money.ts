// Presentation-layer money helpers.
//
// This is NOT the domain money module (src/domain/money). It only parses what a user typed
// into a form and formats cents for display. All safe-to-spend math — the rules that must stay
// unit-testable — lives in the domain module (ADR-0011). Amounts are whole integer cents
// everywhere (ADR-0009); a dollar value only ever exists at this input/output edge.

/**
 * Parse a user-typed dollar amount into whole cents.
 *
 * Accepts things people actually type: "12", "12.5", "12.50", "$1,234.56", " 40 ".
 * Returns `null` when the text is not a valid money amount (so callers can show a friendly
 * message instead of saving a wrong number). The server re-validates regardless — this is for
 * UX, never the trust boundary.
 *
 * By default only non-negative amounts are valid (entry amounts are always > 0, ADR-0009).
 * Pass `{ allowNegative: true }` for the opening balance, which may be negative — an overdrawn
 * start — so a user's starting position reads accurately; otherwise a later deposit would make
 * it look like they have more than they do (ADR-0022).
 */
export function dollarsToCents(
  input: string,
  options: { allowNegative?: boolean } = {},
): number | null {
  const cleaned = input.trim().replace(/[$,\s]/g, "");
  if (cleaned === "") return null;
  // digits, optionally a decimal point with 1–2 digits; an optional leading "-" only when allowed.
  const pattern = options.allowNegative ? /^-?\d+(\.\d{1,2})?$/ : /^\d+(\.\d{1,2})?$/;
  if (!pattern.test(cleaned)) return null;
  const negative = cleaned.startsWith("-");
  const unsigned = negative ? cleaned.slice(1) : cleaned;
  const [whole, frac = ""] = unsigned.split(".");
  const cents = Number(whole) * 100 + Number(frac.padEnd(2, "0"));
  if (!Number.isSafeInteger(cents)) return null;
  return negative ? -cents : cents;
}

/** Format whole cents as US dollars for display, e.g. 123456 → "$1,234.56". */
export function formatCents(cents: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(cents / 100);
}

/**
 * Whole cents to a plain, editable dollar string, e.g. 1250 → "12.50" (no "$", no commas).
 * Used to pre-fill an amount field when editing an entry (FR-34), so `dollarsToCents` can parse
 * it straight back. Always two decimal places. The input is whole cents (ADR-0009), so this is an
 * exact decimal shift, never floating-point rounding, for any amount the app allows.
 */
export function centsToInputValue(cents: number): string {
  return (cents / 100).toFixed(2);
}
