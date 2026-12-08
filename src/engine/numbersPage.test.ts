/**
 * The page "How the numbers are worked out" shows a worked example and the lending bars.
 * Every figure on it is worked out here by the engine, so the page cannot drift from the maths.
 */

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cashAvailableFromReturn } from "./cashAvailable";
import { businessCoverage, globalCashAvailable, globalCoverage, largestLoan } from "./coverage";
import { annualPayments, monthlyPayment } from "./loan";
import { THRESHOLDS } from "./thresholds";

const page = readFileSync("numbers.html", "utf8");
const dollars = (amount: number) => `$${Math.round(amount).toLocaleString("en-US")}`;
const times = (ratio: number) => `${ratio.toFixed(2)}x`;

describe("the page that explains the numbers", () => {
  const loan = { amount: 1_000_000, annualRatePercent: 9.5, termYears: 10 };
  const cash = cashAvailableFromReturn({ businessIncome: 184_200, depreciation: 41_500, interest: 22_800 })!;
  const yearly = annualPayments(loan);
  const household = { ownerWages: 96_000, personalIncomeTax: 36_500, livingCosts: 36_000, householdDebtAnnualPayments: 38_400 };
  const inputs = { cashAvailable: cash, newLoanAnnualPayments: yearly, continuingBusinessDebtAnnualPayments: 0 };

  it("shows the worked example as the engine works it out", () => {
    for (const figure of [
      dollars(cash),
      dollars(monthlyPayment(loan)),
      dollars(yearly),
      `= <b>${times(businessCoverage(inputs)!)}</b>`,
      dollars(globalCashAvailable({ ...inputs, ...household })),
      dollars(yearly + household.householdDebtAnnualPayments),
      `= <b>${times(globalCoverage({ ...inputs, ...household })!)}</b>`,
      dollars(cash / THRESHOLDS.commonBankTargetCoverage.value),
      dollars(largestLoan({ cashAvailable: cash, minimumCoverage: THRESHOLDS.commonBankTargetCoverage.value, annualRatePercent: 9.5, termYears: 10 })),
      `= <b>${times(298_700 / (612_400 - 298_700))}</b>`,
    ]) {
      expect(page, figure).toContain(figure);
    }
  });

  it("shows the lending bars held in thresholds.ts", () => {
    for (const name of ["sbaStandardMinimumCoverage", "sbaSmallLoanMinimumCoverage", "sbaGlobalMinimumCoverage", "commonBankTargetCoverage"] as const) {
      expect(page).toContain(`>${times(THRESHOLDS[name].value)}</span>`);
    }
    expect(page).toContain(dollars(THRESHOLDS.sbaSmallLoanLimit.value));
    expect(page).toContain("SBA SOP 50 10 8.1, effective 1 October 2026");
    expect(THRESHOLDS.sbaStandardMinimumCoverage.checkedOn).toBe("2026-12-06");
    expect(page).toContain("6 December 2026");
  });

  it("makes none of the claims the site must not make", () => {
    expect(page).not.toMatch(/bank-grade|approved by lenders|SBA-compliant|\baccurate\b|guarantee/i);
  });
});
