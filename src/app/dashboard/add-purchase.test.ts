import { describe, it, expect } from "vitest";
import { validatePurchase, MAX_NOTE_LEN, MAX_AMOUNT_CENTS } from "./add-purchase";

describe("validatePurchase (FR-10a)", () => {
  it("accepts a valid purchase and returns cleaned values", () => {
    const result = validatePurchase({ amountCents: 1250, entryDate: "2026-12-14", note: "Lunch" });
    expect(result).toEqual({
      ok: true,
      value: { amountCents: 1250, entryDate: "2026-12-14", note: "Lunch" },
    });
  });

  it("treats the note as optional — missing, null, or blank all become null", () => {
    for (const note of [undefined, null, "", "   "]) {
      const result = validatePurchase({ amountCents: 500, entryDate: "2026-12-14", note });
      expect(result.ok).toBe(true);
      if (result.ok) expect(result.value.note).toBeNull();
    }
  });

  it("trims a note before storing it", () => {
    const result = validatePurchase({ amountCents: 500, entryDate: "2026-12-14", note: "  gas  " });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.note).toBe("gas");
  });

  it("rejects a zero, negative, or non-integer amount", () => {
    for (const amountCents of [0, -100, 12.5, Number.NaN]) {
      expect(validatePurchase({ amountCents, entryDate: "2026-12-14" }).ok).toBe(false);
    }
  });

  it("rejects an invalid date", () => {
    expect(validatePurchase({ amountCents: 500, entryDate: "2026-13-40" }).ok).toBe(false);
    expect(validatePurchase({ amountCents: 500, entryDate: "not-a-date" }).ok).toBe(false);
  });

  it("rejects an amount beyond the int4 column max", () => {
    expect(validatePurchase({ amountCents: MAX_AMOUNT_CENTS + 1, entryDate: "2026-12-14" }).ok).toBe(
      false,
    );
    expect(validatePurchase({ amountCents: MAX_AMOUNT_CENTS, entryDate: "2026-12-14" }).ok).toBe(
      true,
    );
  });

  it("rejects a note longer than the cap", () => {
    const tooLong = "x".repeat(MAX_NOTE_LEN + 1);
    expect(validatePurchase({ amountCents: 500, entryDate: "2026-12-14", note: tooLong }).ok).toBe(
      false,
    );
  });

  it("rejects a non-object draft", () => {
    expect(validatePurchase(null).ok).toBe(false);
    expect(validatePurchase("12.50").ok).toBe(false);
  });
});
