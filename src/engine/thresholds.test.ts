import { describe, expect, it } from "vitest";
import { THRESHOLDS, sbaMinimumCoverage, type Threshold } from "./thresholds";

describe("thresholds", () => {
  it("gives every threshold a meaning, a source and a checked date", () => {
    for (const [name, threshold] of Object.entries(THRESHOLDS) as [string, Threshold][]) {
      expect(threshold.what.length, name).toBeGreaterThan(10);
      expect(threshold.source.length, name).toBeGreaterThan(10);
      expect(threshold.checkedOn, name).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(Number.isFinite(threshold.value), name).toBe(true);
    }
  });

  it("holds the figures read from SOP 50 10 8.1 on 6 December 2026", () => {
    expect(THRESHOLDS.sbaStandardMinimumCoverage.value).toBe(1.15);
    expect(THRESHOLDS.sbaGlobalMinimumCoverage.value).toBe(1);
    expect(THRESHOLDS.sbaSmallLoanMinimumCoverage.value).toBe(1.1);
    expect(THRESHOLDS.sbaSmallLoanLimit.value).toBe(350_000);
    expect(THRESHOLDS.sbaHistoryYears.value).toBe(3);
    expect(THRESHOLDS.sbaSmallLoanInterimMaxAgeDays.value).toBe(120);
    expect(THRESHOLDS.sbaProjectionYearsWhenShort.value).toBe(2);
    expect(THRESHOLDS.commonBankTargetCoverage.value).toBe(1.25);
  });

  it("uses 1.10 up to $350,000 and 1.15 above it", () => {
    expect(sbaMinimumCoverage(100_000)).toBe(1.1);
    expect(sbaMinimumCoverage(350_000)).toBe(1.1);
    expect(sbaMinimumCoverage(350_001)).toBe(1.15);
    expect(sbaMinimumCoverage(1_000_000)).toBe(1.15);
  });

  it("refuses a loan amount that is negative or not a number", () => {
    expect(() => sbaMinimumCoverage(-1)).toThrow(RangeError);
    expect(() => sbaMinimumCoverage(Number.NaN)).toThrow(RangeError);
  });
});
