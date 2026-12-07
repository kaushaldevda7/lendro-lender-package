import { describe, expect, it } from "vitest";
import { cashAvailableFromReturn } from "./cashAvailable";
import { harborStreetBakery } from "./testdata/harborStreetBakery";

describe("cash available from a tax return", () => {
  it("reproduces the approved design's sample years", () => {
    for (const year of [2025, 2024] as const) {
      const y = harborStreetBakery.years[year];
      expect(
        cashAvailableFromReturn({
          businessIncome: y.ordinaryBusinessIncome,
          depreciation: y.depreciation,
          interest: y.interest,
        }),
      ).toBe(y.cashAvailable);
    }
  });

  it("adds back to a loss: -20,000 + 15,000 + 8,000 = 3,000", () => {
    expect(cashAvailableFromReturn({ businessIncome: -20_000, depreciation: 15_000, interest: 8_000 })).toBe(3_000);
  });

  it("is not known when a line is missing, and a typed zero still counts", () => {
    expect(cashAvailableFromReturn({ businessIncome: 100, depreciation: null, interest: 5 })).toBeNull();
    expect(cashAvailableFromReturn({ businessIncome: 100, depreciation: 0, interest: 0 })).toBe(100);
  });
});
