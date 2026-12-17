/**
 * The free global cash flow calculator: the typed boxes, and how they become a result. Pure, so it is tested without
 * a browser. The maths is the check's own (`runCheck` and the engine's sums), so this page and the check give one answer.
 * A box that is empty or not a number is never counted as zero silently, except those that say they may be left empty.
 */

import { runCheck } from "../engine/check";
import { businessDebtPayments, globalCashAvailable } from "../engine/coverage";
import { THRESHOLDS } from "../engine/thresholds";
import { typedAmount } from "../app/review";
import { notNegative, times, type Problem as FieldProblem } from "./coverage";

/** The boxes, holding text exactly as typed. */
export interface GlobalForm {
  /** Cash the business has for debt payments in a year. May be a loss, typed as -12,000 or (12,000). */
  cash: string;
  /** Wages the owners take from the business, for a year. Zero is typed as 0. */
  wages: string;
  /** The owners' personal income tax for the year. */
  tax: string;
  /** Household living costs for a year, the owner's own estimate. */
  living: string;
  /** The new loan. */
  amount: string;
  rate: string;
  term: string;
  /** Monthly payments on other business loans that stay in place. Empty means none. */
  otherMonthly: string;
  /** Monthly payments on household loans, such as a mortgage or a car loan. Empty means none. */
  householdMonthly: string;
  /** Another business the owners hold 20% or more of: its cash for debt payments in a year. Empty means there is none. */
  secondCash: string;
  /** That business's monthly loan payments. Empty means none. */
  secondMonthly: string;
}

export type GlobalField = keyof GlobalForm;
export type Problem = Omit<FieldProblem, "field"> & { field: GlobalField };

export interface GlobalResult {
  /** The business's cash for debt payments. */
  cashAvailable: number;
  ownerWages: number;
  personalIncomeTax: number;
  livingCosts: number;
  /** Null when no other business was typed. */
  secondBusinessCash: number | null;
  /** Business cash, plus wages, less tax and living costs, plus the other business. */
  globalCash: number;
  newLoanMonthlyPayment: number;
  newLoanAnnualPayments: number;
  /** Twelve months of each. */
  otherAnnualPayments: number;
  householdAnnualPayments: number;
  secondBusinessAnnualPayments: number;
  /** Every payment above, for a year. */
  allAnnualPayments: number;
  /** Global cash divided by all payments. */
  coverage: number;
  /** SBA's lowest coverage with the owners included. */
  minimum: number;
  meetsMinimum: boolean;
  /** The business on its own: its cash divided by its own loan payments. */
  businessCoverage: number;
}

/** The made-up sample company and its owner's household. */
export const SAMPLE: GlobalForm = {
  cash: "248,500",
  wages: "96,000",
  tax: "36,500",
  living: "36,000",
  amount: "1,000,000",
  rate: "9.5",
  term: "10",
  otherMonthly: "",
  householdMonthly: "3,200",
  secondCash: "",
  secondMonthly: "",
};

const empty = (text: string) => text.trim() === "";

/** In plain words, what is still wrong or missing. Empty when the calculator can run. */
export function problems(form: GlobalForm): Problem[] {
  const out: Problem[] = [];
  const cash = typedAmount(form.cash);
  const amount = notNegative(form.amount);
  const rate = notNegative(form.rate);
  const term = notNegative(form.term);
  if (cash === null || cash === undefined) out.push({ field: "cash", text: "Enter the cash available for debt payments in a year." });
  if (notNegative(form.wages) === undefined) out.push({ field: "wages", text: "Enter the wages the owners take from the business in a year. Type 0 if there are none." });
  if (notNegative(form.tax) === undefined) out.push({ field: "tax", text: "Enter the personal income tax for the year. Type 0 if there was none." });
  if (notNegative(form.living) === undefined) out.push({ field: "living", text: "Enter what the household spends in a year." });
  if (amount === undefined || amount === 0) out.push({ field: "amount", text: "Enter the loan amount." });
  if (rate === undefined || rate > 40) out.push({ field: "rate", text: "Enter the interest rate as a percentage, such as 9.5." });
  // A term of less than half a month has no monthly payment.
  if (term === undefined || Math.round(term * 12) < 1 || term > 40) out.push({ field: "term", text: "Enter the term in years." });
  if (!empty(form.otherMonthly) && notNegative(form.otherMonthly) === undefined) {
    out.push({ field: "otherMonthly", text: "Other business loan payments: enter the monthly amount, or leave the box empty." });
  }
  if (!empty(form.householdMonthly) && notNegative(form.householdMonthly) === undefined) {
    out.push({ field: "householdMonthly", text: "Household loan payments: enter the monthly amount, or leave the box empty." });
  }
  if (!empty(form.secondCash) && typedAmount(form.secondCash) === undefined) {
    out.push({ field: "secondCash", text: "Another business: enter its cash for a year, or leave both of its boxes empty." });
  }
  // Loan payments of a business with no cash typed would be counted against nothing.
  if (empty(form.secondCash) && !empty(form.secondMonthly)) {
    out.push({ field: "secondCash", text: "Another business: enter its cash for a year, or clear its loan payments." });
  }
  if (!empty(form.secondMonthly) && notNegative(form.secondMonthly) === undefined) {
    out.push({ field: "secondMonthly", text: "Another business's loan payments: enter the monthly amount, or leave the box empty." });
  }
  return out;
}

/** The result. Null while a box still has a problem. */
export function calculate(form: GlobalForm): GlobalResult | null {
  if (problems(form).length > 0) return null;
  const cashAvailable = typedAmount(form.cash) as number;
  const ownerWages = notNegative(form.wages)!;
  const personalIncomeTax = notNegative(form.tax)!;
  const livingCosts = notNegative(form.living)!;
  const otherAnnualPayments = (notNegative(form.otherMonthly) ?? 0) * 12;
  const householdAnnualPayments = (notNegative(form.householdMonthly) ?? 0) * 12;
  const secondBusinessCash = empty(form.secondCash) ? null : (typedAmount(form.secondCash) as number);
  const secondBusinessAnnualPayments = secondBusinessCash === null ? 0 : (notNegative(form.secondMonthly) ?? 0) * 12;

  const check = runCheck({
    loan: { amount: notNegative(form.amount)!, annualRatePercent: notNegative(form.rate)!, termYears: notNegative(form.term)! },
    years: [{ year: 0, cashAvailable, ownerWages, personalIncomeTax }],
    livingCosts,
    continuingBusinessDebtAnnualPayments: otherAnnualPayments,
    householdDebtAnnualPayments: householdAnnualPayments,
    ...(secondBusinessCash === null ? {} : { otherBusiness: { cashAvailable: secondBusinessCash, debtAnnualPayments: secondBusinessAnnualPayments } }),
  });
  const year = check.years[0]!;
  // A loan amount above zero with at least one payment always has both figures.
  if (year.globalCoverage === null || year.globalMeetsSbaMinimum === null || year.businessCoverage === null) return null;

  // The two halves of the sum, for showing. They are the engine's own, and a test holds that they give the check's figure.
  const business = { cashAvailable, newLoanAnnualPayments: check.newLoanAnnualPayments, continuingBusinessDebtAnnualPayments: otherAnnualPayments };
  const globalCash = globalCashAvailable({
    ...business,
    ownerWages,
    personalIncomeTax,
    livingCosts,
    householdDebtAnnualPayments: householdAnnualPayments,
    otherBusinessCashAvailable: secondBusinessCash ?? 0,
  });
  return {
    cashAvailable,
    ownerWages,
    personalIncomeTax,
    livingCosts,
    secondBusinessCash,
    globalCash,
    newLoanMonthlyPayment: check.newLoanMonthlyPayment,
    newLoanAnnualPayments: check.newLoanAnnualPayments,
    otherAnnualPayments,
    householdAnnualPayments,
    secondBusinessAnnualPayments,
    allAnnualPayments: businessDebtPayments(business) + householdAnnualPayments + secondBusinessAnnualPayments,
    coverage: year.globalCoverage,
    minimum: THRESHOLDS.sbaGlobalMinimumCoverage.value,
    meetsMinimum: year.globalMeetsSbaMinimum,
    businessCoverage: year.businessCoverage,
  };
}

/** The line under the figure. It says where the figure stands, and never what a lender will decide. */
export function statusLine(result: GlobalResult): { text: string; tone: "good" | "bad" } {
  if (result.meetsMinimum) {
    return { text: `At or above ${times(result.minimum)}, the SBA minimum with the owners included.`, tone: "good" };
  }
  if (result.globalCash <= 0) {
    return { text: "After tax and living costs, no cash is left for these payments.", tone: "bad" };
  }
  return { text: `Below ${times(result.minimum)}. With the household included, the cash does not cover these payments.`, tone: "bad" };
}
