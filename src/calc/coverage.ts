/**
 * The free coverage calculator: the typed boxes, and how they become a result. Pure, so it is tested without a browser.
 * The maths is the check's own (`runCheck`), so the calculator and the check can never give two answers.
 * A box that is empty or not a number is never counted as zero silently, except the two that say they may be left empty.
 */

import { runCheck, type Standing } from "../engine/check";
import { cashAvailableFromReturn } from "../engine/cashAvailable";
import { coverageStatus } from "../app/questions";
import { typedAmount } from "../app/review";

/** The boxes, holding text exactly as typed. */
export interface CalculatorForm {
  /** Cash the business has for debt payments in a year. May be a loss, typed as -12,000 or (12,000). */
  cash: string;
  /** The new loan. */
  amount: string;
  rate: string;
  term: string;
  /** Monthly payments on other business loans that stay in place. Empty means none. */
  otherMonthly: string;
}

export type CalculatorField = keyof CalculatorForm;

export interface Problem {
  field: CalculatorField;
  text: string;
}

export interface CalculatorResult {
  newLoanMonthlyPayment: number;
  newLoanAnnualPayments: number;
  /** Twelve months of the other business loan payments. */
  otherAnnualPayments: number;
  /** The new loan and the other business loans together, for a year. */
  allAnnualPayments: number;
  cashAvailable: number;
  /** Cash available divided by a year of payments. */
  coverage: number;
  standing: Standing;
  /** The line under the coverage figure, in the check's own words. */
  status: { text: string; tone: "good" | "warn" | "bad" | "none" };
  /** SBA's lowest business coverage for a loan of this size. */
  sbaMinimum: number;
  /** The common bank target. Not an SBA rule. */
  bankTarget: number;
  /** The largest loans this cash supports at this rate and term, rounded down to $10,000. */
  largestLoan: { atSbaMinimum: number; atBankTarget: number };
}

export const SAMPLE: CalculatorForm = { cash: "248,500", amount: "1,000,000", rate: "9.5", term: "10", otherMonthly: "" };

/** A typed amount that must be zero or more. Undefined when the box does not hold one. */
export function notNegative(text: string): number | undefined {
  const value = typedAmount(text);
  return value === null || value === undefined || value < 0 ? undefined : value;
}

/**
 * Cash available from three lines of a tax return: business income, plus depreciation, plus interest.
 * Null until all three boxes hold a number. Business income may be a loss.
 */
export function cashFromReturnLines(income: string, depreciation: string, interest: string): number | null {
  const businessIncome = typedAmount(income);
  const dep = notNegative(depreciation);
  const int = notNegative(interest);
  if (businessIncome === null || businessIncome === undefined || dep === undefined || int === undefined) return null;
  return cashAvailableFromReturn({ businessIncome, depreciation: dep, interest: int });
}

/** In plain words, what is still wrong or missing. Empty when the calculator can run. */
export function problems(form: CalculatorForm): Problem[] {
  const out: Problem[] = [];
  const cash = typedAmount(form.cash);
  const amount = notNegative(form.amount);
  const rate = notNegative(form.rate);
  const term = notNegative(form.term);
  if (cash === null || cash === undefined) out.push({ field: "cash", text: "Enter the cash available for debt payments in a year." });
  if (amount === undefined || amount === 0) out.push({ field: "amount", text: "Enter the loan amount." });
  if (rate === undefined || rate > 40) out.push({ field: "rate", text: "Enter the interest rate as a percentage, such as 9.5." });
  // A term of less than half a month has no monthly payment.
  if (term === undefined || Math.round(term * 12) < 1 || term > 40) out.push({ field: "term", text: "Enter the term in years." });
  if (form.otherMonthly.trim() !== "" && notNegative(form.otherMonthly) === undefined) {
    out.push({ field: "otherMonthly", text: "Other business loan payments: enter the monthly amount, or leave the box empty." });
  }
  return out;
}

/** The result. Null while a box still has a problem. */
export function calculate(form: CalculatorForm): CalculatorResult | null {
  if (problems(form).length > 0) return null;
  const cashAvailable = typedAmount(form.cash) as number;
  const otherAnnualPayments = (notNegative(form.otherMonthly) ?? 0) * 12;
  // One year, with nothing for the household: the calculator shows business coverage only.
  const check = runCheck({
    loan: { amount: notNegative(form.amount)!, annualRatePercent: notNegative(form.rate)!, termYears: notNegative(form.term)! },
    years: [{ year: 0, cashAvailable, ownerWages: 0, personalIncomeTax: 0 }],
    livingCosts: 0,
    continuingBusinessDebtAnnualPayments: otherAnnualPayments,
    householdDebtAnnualPayments: 0,
  });
  const year = check.years[0]!;
  // A loan amount above zero with at least one payment always has a coverage figure.
  if (year.businessCoverage === null || year.businessStanding === null) return null;
  return {
    newLoanMonthlyPayment: check.newLoanMonthlyPayment,
    newLoanAnnualPayments: check.newLoanAnnualPayments,
    otherAnnualPayments,
    allAnnualPayments: check.newLoanAnnualPayments + otherAnnualPayments,
    cashAvailable,
    coverage: year.businessCoverage,
    standing: year.businessStanding,
    status: coverageStatus(check),
    sbaMinimum: check.sbaMinimum,
    bankTarget: check.bankTarget,
    largestLoan: check.largestLoan,
  };
}

/** Whole dollars, such as $155,277 or -$12,000. */
export function dollars(amount: number): string {
  const rounded = Math.round(amount);
  return `${rounded < 0 ? "-" : ""}$${Math.abs(rounded).toLocaleString("en-US")}`;
}

/** A coverage figure, such as 1.60x. */
export function times(ratio: number): string {
  return `${ratio.toFixed(2)}x`;
}
