import { describe, it, expect } from "vitest";
import { validateConfirmedAmount, MAX_AMOUNT_CENTS } from "./confirm-pay";

describe("validateConfirmedAmount (FR-7)", () => {
  it("accepts the expected amount unchanged", () => {
    expect(validateConfirmedAmount({ amountCents: 120_000 })).toEqual({
      ok: true,
      value: { amountCents: 120_000 },
    });
  });

  it("accepts a changed amount — a smaller paycheck is counted as entered", () => {
    expect(validateConfirmedAmount({ amountCents: 115_000 })).toEqual({
      ok: true,
      value: { amountCents: 115_000 },
    });
  });

  it("rejects a zero, negative, or non-integer amount", () => {
    for (const amountCents of [0, -100, 12.5, Number.NaN]) {
      expect(validateConfirmedAmount({ amountCents }).ok).toBe(false);
    }
  });

  it("rejects an amount beyond the int4 column max, accepts the max itself", () => {
    expect(validateConfirmedAmount({ amountCents: MAX_AMOUNT_CENTS + 1 }).ok).toBe(false);
    expect(validateConfirmedAmount({ amountCents: MAX_AMOUNT_CENTS }).ok).toBe(true);
  });

  it("rejects a non-object draft", () => {
    expect(validateConfirmedAmount(null).ok).toBe(false);
    expect(validateConfirmedAmount("1200").ok).toBe(false);
  });
});
