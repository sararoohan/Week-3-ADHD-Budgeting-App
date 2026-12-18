// Unit tests for the presentation-layer money helpers. Relative import (not "@/"): Vitest
// resolves "@/" only for `import type`, not runtime values.

import { describe, it, expect } from "vitest";
import { centsToInputValue, dollarsToCents, formatCents } from "./money";

describe("centsToInputValue", () => {
  it("renders whole cents as a plain two-decimal dollar string (no $ or commas)", () => {
    expect(centsToInputValue(1250)).toBe("12.50");
    expect(centsToInputValue(5)).toBe("0.05");
    expect(centsToInputValue(100)).toBe("1.00");
    expect(centsToInputValue(0)).toBe("0.00");
    expect(centsToInputValue(123456)).toBe("1234.56"); // no thousands separator, unlike formatCents
  });

  it("round-trips through dollarsToCents, so an edit pre-fill parses back to the same amount", () => {
    for (const cents of [1, 5, 99, 100, 1250, 999999]) {
      expect(dollarsToCents(centsToInputValue(cents))).toBe(cents);
    }
  });

  it("is a plain decimal, distinct from the display format", () => {
    expect(formatCents(123456)).toBe("$1,234.56");
    expect(centsToInputValue(123456)).toBe("1234.56");
  });
});
