import { describe, expect, it } from "vitest";
import { runCheck, type CheckInputs } from "./check";
import { harborStreetBakery as bakery } from "./testdata/harborStreetBakery";

const shown = (value: number | null) => (value === null ? null : Math.round(value * 100) / 100);

const base: CheckInputs = {
  loan: bakery.loan,
  years: [
    // Deliberately out of order: the check sorts newest first.
    { year: 2024, cashAvailable: 270_400, ownerWages: 96_000, personalIncomeTax: 38_900 },
    { year: 2025, cashAvailable: 248_500, ownerWages: 96_000, personalIncomeTax: 36_500 },
    // A made-up third year. 255,000 / 155,277 = 1.64. (255,000 + 96,000 - 37,000 - 36,000) / 193,677 = 1.44.
    { year: 2023, cashAvailable: 255_000, ownerWages: 96_000, personalIncomeTax: 37_000 },
  ],
  livingCosts: bakery.livingCosts,
  continuingBusinessDebtAnnualPayments: 0,
  householdDebtAnnualPayments: 38_400,
};

describe("the free check", () => {
  it("reproduces the approved design for the sample company, over three years", () => {
    const result = runCheck(base);
    expect(Math.round(result.newLoanMonthlyPayment)).toBe(12_940);
    expect(result.sbaMinimum).toBe(1.15);
    expect(result.bankTarget).toBe(1.25);
    expect(result.years.map((y) => y.year)).toEqual([2025, 2024, 2023]);
    expect(result.years.map((y) => shown(y.businessCoverage))).toEqual([1.6, 1.74, 1.64]);
    expect(result.years.map((y) => shown(y.globalCoverage))).toEqual([1.4, 1.51, 1.44]);
    expect(result.years.every((y) => y.businessStanding === "meetsBankTarget")).toBe(true);
    expect(result.years.every((y) => y.globalMeetsSbaMinimum === true)).toBe(true);
    expect(result.largestLoan).toEqual({ atSbaMinimum: 1_390_000, atBankTarget: 1_280_000 });
    expect(result.lenderWillAskForProjections).toBe(false);
  });

  it("counts another business the owners hold: its cash is added and its debt payments too", () => {
    // 2025: (248,500 + 96,000 - 36,500 - 36,000 + 40,000) / (155,277 + 38,400 + 25,000) = 312,000 / 218,677 = 1.43.
    const result = runCheck({ ...base, otherBusiness: { cashAvailable: 40_000, debtAnnualPayments: 25_000 } });
    expect(shown(result.years[0]!.globalCoverage)).toBe(1.43);
    // Business coverage is about this business only, so it does not move.
    expect(shown(result.years[0]!.businessCoverage)).toBe(1.6);
  });

  it("says a loan meets SBA's minimum when it is between 1.15 and 1.25", () => {
    // $1,300,000: payments of 201,860 a year. 248,500 / 201,860 = 1.23.
    const result = runCheck({ ...base, loan: { ...bakery.loan, amount: 1_300_000 } });
    expect(shown(result.years[0]!.businessCoverage)).toBe(1.23);
    expect(result.years[0]!.businessStanding).toBe("meetsSbaMinimum");
    expect(result.lenderWillAskForProjections).toBe(false);
  });

  it("flags a loan below SBA's minimum and expects projections", () => {
    // $1,500,000: 1.07, which covers the payments but is under 1.15.
    const result = runCheck({ ...base, loan: { ...bakery.loan, amount: 1_500_000 } });
    expect(result.years[0]!.businessStanding).toBe("belowSbaMinimum");
    expect(result.lenderWillAskForProjections).toBe(true);
  });

  it("flags cash flow that does not cover the payments", () => {
    const result = runCheck({ ...base, loan: { ...bakery.loan, amount: 2_000_000 } });
    expect(result.years[0]!.businessStanding).toBe("doesNotCover");
  });

  it("uses the 1.10 minimum for a loan of $350,000 or less", () => {
    const result = runCheck({ ...base, loan: { ...bakery.loan, amount: 350_000 } });
    expect(result.sbaMinimum).toBe(1.1);
  });

  it("caps the 1.10 rule at $350,000 when sizing a weak business", () => {
    // 40,000 of cash supports about 234,000 at 1.10 and about 224,000 at 1.15.
    const weak = runCheck({
      ...base,
      years: [{ year: 2025, cashAvailable: 40_000, ownerWages: 0, personalIncomeTax: 0 }],
    });
    expect(weak.largestLoan.atSbaMinimum).toBe(230_000);
    // 70,000 of cash supports about 410,000 at 1.10, but that rule stops at 350,000; 1.15 supports about 392,000.
    const middling = runCheck({
      ...base,
      years: [{ year: 2025, cashAvailable: 70_000, ownerWages: 0, personalIncomeTax: 0 }],
    });
    expect(middling.largestLoan.atSbaMinimum).toBe(390_000);
  });

  it("counts a business debt that stays in place", () => {
    const result = runCheck({ ...base, continuingBusinessDebtAnnualPayments: 25_800 });
    expect(shown(result.years[0]!.businessCoverage)).toBe(1.37);
    expect(result.largestLoan.atBankTarget).toBe(1_110_000);
  });

  it("refuses no years, more than three years, or a repeated year", () => {
    const one = base.years[0]!;
    expect(() => runCheck({ ...base, years: [] })).toThrow(RangeError);
    expect(() => runCheck({ ...base, years: [...base.years, { ...one, year: 2022 }] })).toThrow(RangeError);
    expect(() => runCheck({ ...base, years: [one, one] })).toThrow(RangeError);
  });
});
