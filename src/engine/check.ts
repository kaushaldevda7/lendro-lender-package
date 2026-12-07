/**
 * The free check: coverage for up to three years, set against SBA's minimums and the common bank target.
 * Pure function. Nothing is rounded here.
 */

import { businessCoverage, globalCoverage, largestLoan } from "./coverage";
import { annualPayments, monthlyPayment, type LoanTerms } from "./loan";
import { THRESHOLDS, sbaMinimumCoverage } from "./thresholds";

export interface YearFigures {
  /** The tax year, such as 2025. */
  year: number;
  /** Cash the business had available to pay debt in the year. */
  cashAvailable: number;
  /** Wages the owners took from the business. */
  ownerWages: number;
  /** The owners' personal income tax for the year. */
  personalIncomeTax: number;
}

export interface CheckInputs {
  loan: LoanTerms;
  /** One to three years, in any order. */
  years: readonly YearFigures[];
  /** The owners' household living costs for a year. */
  livingCosts: number;
  /** Yearly payments on business debts that stay in place after the new loan. */
  continuingBusinessDebtAnnualPayments: number;
  /** Yearly payments on household debts, such as a mortgage or car loan. */
  householdDebtAnnualPayments: number;
  /** Another business the owners hold 20% or more of: its yearly cash for debt payments, and its yearly debt payments. */
  otherBusiness?: { cashAvailable: number; debtAnnualPayments: number };
}

/** Where a business coverage figure stands, from weakest to strongest. */
export type Standing =
  | "doesNotCover" // below 1.0: cash flow does not cover the payments
  | "belowSbaMinimum" // covers the payments, but below SBA's minimum
  | "meetsSbaMinimum" // at or above SBA's minimum, below the common bank target
  | "meetsBankTarget"; // at or above the common bank target

export interface YearResult {
  year: number;
  businessCoverage: number | null;
  businessStanding: Standing | null;
  globalCoverage: number | null;
  /** Whether global coverage is at or above SBA's minimum. */
  globalMeetsSbaMinimum: boolean | null;
}

export interface CheckResult {
  newLoanMonthlyPayment: number;
  newLoanAnnualPayments: number;
  /** SBA's minimum business coverage for a loan of this size. */
  sbaMinimum: number;
  /** The common bank target. Not an SBA rule. */
  bankTarget: number;
  /** Newest year first. */
  years: YearResult[];
  /** Largest loans the newest year's cash flow supports. */
  largestLoan: { atSbaMinimum: number; atBankTarget: number };
  /** True when the newest year falls below SBA's minimum, so a lender will ask for projections. */
  lenderWillAskForProjections: boolean;
}

function standing(coverage: number | null, sbaMinimum: number, bankTarget: number): Standing | null {
  if (coverage === null) return null;
  if (coverage < 1) return "doesNotCover";
  if (coverage < sbaMinimum) return "belowSbaMinimum";
  if (coverage < bankTarget) return "meetsSbaMinimum";
  return "meetsBankTarget";
}

export function runCheck(inputs: CheckInputs): CheckResult {
  const maxYears = THRESHOLDS.sbaHistoryYears.value;
  if (inputs.years.length < 1 || inputs.years.length > maxYears) {
    throw new RangeError(`years must hold between 1 and ${maxYears} years`);
  }
  if (new Set(inputs.years.map((y) => y.year)).size !== inputs.years.length) {
    throw new RangeError("each year may appear only once");
  }

  const newLoanAnnualPayments = annualPayments(inputs.loan);
  const sbaMinimum = sbaMinimumCoverage(inputs.loan.amount);
  const bankTarget = THRESHOLDS.commonBankTargetCoverage.value;
  const globalMinimum = THRESHOLDS.sbaGlobalMinimumCoverage.value;
  const continuing = inputs.continuingBusinessDebtAnnualPayments;

  const years = [...inputs.years]
    .sort((a, b) => b.year - a.year)
    .map((y): YearResult => {
      const business = businessCoverage({
        cashAvailable: y.cashAvailable,
        newLoanAnnualPayments,
        continuingBusinessDebtAnnualPayments: continuing,
      });
      const global = globalCoverage({
        cashAvailable: y.cashAvailable,
        newLoanAnnualPayments,
        continuingBusinessDebtAnnualPayments: continuing,
        ownerWages: y.ownerWages,
        personalIncomeTax: y.personalIncomeTax,
        livingCosts: inputs.livingCosts,
        householdDebtAnnualPayments: inputs.householdDebtAnnualPayments,
        otherBusinessCashAvailable: inputs.otherBusiness?.cashAvailable ?? 0,
        otherBusinessDebtAnnualPayments: inputs.otherBusiness?.debtAnnualPayments ?? 0,
      });
      return {
        year: y.year,
        businessCoverage: business,
        businessStanding: standing(business, sbaMinimum, bankTarget),
        globalCoverage: global,
        globalMeetsSbaMinimum: global === null ? null : global >= globalMinimum,
      };
    });

  const newest = [...inputs.years].sort((a, b) => b.year - a.year)[0]!;
  const sizing = {
    cashAvailable: newest.cashAvailable,
    continuingBusinessDebtAnnualPayments: continuing,
    annualRatePercent: inputs.loan.annualRatePercent,
    termYears: inputs.loan.termYears,
  };
  const smallLimit = THRESHOLDS.sbaSmallLoanLimit.value;
  const atStandard = largestLoan({ ...sizing, minimumCoverage: THRESHOLDS.sbaStandardMinimumCoverage.value });
  const atSmall = Math.min(
    largestLoan({ ...sizing, minimumCoverage: THRESHOLDS.sbaSmallLoanMinimumCoverage.value }),
    smallLimit,
  );

  const newestStanding = years[0]!.businessStanding;
  return {
    newLoanMonthlyPayment: monthlyPayment(inputs.loan),
    newLoanAnnualPayments,
    sbaMinimum,
    bankTarget,
    years,
    largestLoan: {
      // The 1.10 rule only reaches loans up to the small-loan limit; above it the 1.15 rule applies.
      atSbaMinimum: Math.max(atStandard, atSmall),
      atBankTarget: largestLoan({ ...sizing, minimumCoverage: bankTarget }),
    },
    lenderWillAskForProjections: newestStanding === "doesNotCover" || newestStanding === "belowSbaMinimum",
  };
}
