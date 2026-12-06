import { describe, expect, it } from "vitest";
import { businessCoverage, globalCashAvailable, globalCoverage, largestLoan } from "./coverage";
import { annualPayments } from "./loan";
import { harborStreetBakery as bakery } from "./testdata/harborStreetBakery";

/** Coverage as it is shown: two decimal places. */
function shown(value: number | null): number | null {
  return value === null ? null : Math.round(value * 100) / 100;
}

const newLoanAnnualPayments = annualPayments(bakery.loan);

/** Mortgage and car loan: (2,400 + 800) x 12 = 38,400. */
const householdDebtAnnualPayments = bakery.existingLoans
  .filter((loan) => loan.household && !loan.paidOffByNewLoan)
  .reduce((sum, loan) => sum + loan.monthlyPayment * 12, 0);

const year2025 = bakery.years[2025];
const year2024 = bakery.years[2024];

describe("business coverage", () => {
  it("matches the approved design: 1.60 for 2025 and 1.74 for 2024", () => {
    expect(shown(businessCoverage({ cashAvailable: year2025.cashAvailable, newLoanAnnualPayments }))).toBe(1.6);
    expect(shown(businessCoverage({ cashAvailable: year2024.cashAvailable, newLoanAnnualPayments }))).toBe(1.74);
  });

  it("matches the approved design when the loan is $1,500,000: 1.07", () => {
    const payments = annualPayments({ ...bakery.loan, amount: 1_500_000 });
    expect(shown(businessCoverage({ cashAvailable: year2025.cashAvailable, newLoanAnnualPayments: payments }))).toBe(1.07);
  });

  it("matches the approved design when the term is 25 years: 2.37", () => {
    const payments = annualPayments({ ...bakery.loan, termYears: 25 });
    expect(shown(businessCoverage({ cashAvailable: year2025.cashAvailable, newLoanAnnualPayments: payments }))).toBe(2.37);
  });

  it("counts a business debt that stays in place", () => {
    // The equipment loan at 2,150 a month, if the new loan did not pay it off: 25,800 a year.
    // 248,500 / (155,277 + 25,800) = 1.37.
    const coverage = businessCoverage({
      cashAvailable: year2025.cashAvailable,
      newLoanAnnualPayments,
      continuingBusinessDebtAnnualPayments: 2_150 * 12,
    });
    expect(shown(coverage)).toBe(1.37);
  });

  it("is null when there is nothing to pay", () => {
    expect(businessCoverage({ cashAvailable: 100_000, newLoanAnnualPayments: 0 })).toBeNull();
  });

  it("is negative in a loss year", () => {
    expect(businessCoverage({ cashAvailable: -50_000, newLoanAnnualPayments: 100_000 })).toBe(-0.5);
  });

  it("refuses negative payments", () => {
    expect(() => businessCoverage({ cashAvailable: 1, newLoanAnnualPayments: -1 })).toThrow(RangeError);
  });
});

describe("global coverage", () => {
  const inputs2025 = {
    cashAvailable: year2025.cashAvailable,
    newLoanAnnualPayments,
    ownerWages: year2025.officerCompensation,
    personalIncomeTax: year2025.personalIncomeTax,
    livingCosts: bakery.livingCosts,
    householdDebtAnnualPayments,
  };
  const inputs2024 = {
    ...inputs2025,
    cashAvailable: year2024.cashAvailable,
    ownerWages: year2024.officerCompensation,
    personalIncomeTax: year2024.personalIncomeTax,
  };

  it("uses the household debts in the sample: 38,400 a year", () => {
    expect(householdDebtAnnualPayments).toBe(38_400);
  });

  it("adds the owners' wages and takes off their tax and living costs", () => {
    // 248,500 + 96,000 - 36,500 - 36,000 = 272,000.
    expect(globalCashAvailable(inputs2025)).toBe(272_000);
  });

  it("matches the approved design: 1.40 for 2025 and 1.51 for 2024", () => {
    expect(shown(globalCoverage(inputs2025))).toBe(1.4);
    expect(shown(globalCoverage(inputs2024))).toBe(1.51);
  });

  it("is null when there is nothing to pay", () => {
    expect(
      globalCoverage({ ...inputs2025, newLoanAnnualPayments: 0, householdDebtAnnualPayments: 0 }),
    ).toBeNull();
  });
});

describe("largest loan", () => {
  const base = {
    cashAvailable: year2025.cashAvailable,
    annualRatePercent: bakery.loan.annualRatePercent,
    termYears: bakery.loan.termYears,
  };

  it("matches the approved design: $1,280,000 at 1.25", () => {
    expect(largestLoan({ ...base, minimumCoverage: 1.25 })).toBe(1_280_000);
  });

  it("matches the approved design with a 25-year term: $1,890,000", () => {
    expect(largestLoan({ ...base, termYears: 25, minimumCoverage: 1.25 })).toBe(1_890_000);
  });

  it("is larger at SBA's 1.15 minimum: $1,390,000", () => {
    // 248,500 / 1.15 = 216,087 a year of payments, which supports about 1,391,600.
    expect(largestLoan({ ...base, minimumCoverage: 1.15 })).toBe(1_390_000);
  });

  it("is smaller when a business debt stays in place: $1,110,000", () => {
    // (248,500 / 1.25) - 25,800 = 173,000 a year of payments, which supports about 1,114,100.
    expect(
      largestLoan({ ...base, minimumCoverage: 1.25, continuingBusinessDebtAnnualPayments: 2_150 * 12 }),
    ).toBe(1_110_000);
  });

  it("gives the exact figure when rounding is off", () => {
    const exact = largestLoan({ ...base, minimumCoverage: 1.25, roundDownTo: 0 });
    expect(exact).toBeGreaterThan(1_280_000);
    expect(exact).toBeLessThan(1_281_000);
  });

  it("is zero when the cash cannot cover the debts that stay", () => {
    expect(
      largestLoan({ ...base, minimumCoverage: 1.25, continuingBusinessDebtAnnualPayments: 300_000 }),
    ).toBe(0);
    expect(largestLoan({ ...base, cashAvailable: -10_000, minimumCoverage: 1.25 })).toBe(0);
  });

  it("refuses a minimum coverage of zero or less", () => {
    expect(() => largestLoan({ ...base, minimumCoverage: 0 })).toThrow(RangeError);
  });
});
