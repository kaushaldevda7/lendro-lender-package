/**
 * The free "how much can I borrow" calculator: the typed boxes, and how they become a result. Pure, so it is tested
 * without a browser. The maths is the check's own (`runCheck`): the largest loan here is the one the check shows.
 * A box that is empty or not a number is never counted as zero silently, except the one that says it may be left empty.
 */

import { runCheck } from "../engine/check";
import { typedAmount } from "../app/review";
import { dollars, notNegative, times, type Problem as FieldProblem } from "./coverage";

/** The boxes, holding text exactly as typed. */
export interface BorrowForm {
  /** Cash the business has for debt payments in a year. May be a loss, typed as -12,000 or (12,000). */
  cash: string;
  rate: string;
  term: string;
  /** Monthly payments on other business loans that stay in place. Empty means none. */
  otherMonthly: string;
}

export type BorrowField = keyof BorrowForm;
export type Problem = FieldProblem & { field: BorrowField };

/** The largest loan that keeps coverage at or above one bar, and what it costs. */
export interface Ceiling {
  /** The coverage the loan must keep, such as 1.25. */
  bar: number;
  /** The largest loan, rounded down to $10,000. Zero when the cash supports no new loan at this bar. */
  amount: number;
  monthlyPayment: number;
  annualPayments: number;
  /** Coverage with a loan of this size. Null when the amount is zero and no other loan stays. */
  coverage: number | null;
}

export interface BorrowResult {
  cashAvailable: number;
  /** Twelve months of the other business loan payments. */
  otherAnnualPayments: number;
  /** At the common bank target. Not an SBA rule. */
  atBankTarget: Ceiling;
  /** At SBA's lowest business coverage for a loan of that size. */
  atSbaMinimum: Ceiling;
  /** Cash available divided by the bank target: what all business loan payments may come to in a year. */
  paymentsAtBankTarget: number;
  /** That, less the other business loans, for a month. Zero or less means no room for a new loan. */
  monthlyRoomAtBankTarget: number;
}

export const SAMPLE: BorrowForm = { cash: "248,500", rate: "9.5", term: "10", otherMonthly: "" };

/** In plain words, what is still wrong or missing. Empty when the calculator can run. */
export function problems(form: BorrowForm): Problem[] {
  const out: Problem[] = [];
  const cash = typedAmount(form.cash);
  const rate = notNegative(form.rate);
  const term = notNegative(form.term);
  if (cash === null || cash === undefined) out.push({ field: "cash", text: "Enter the cash available for debt payments in a year." });
  if (rate === undefined || rate > 40) out.push({ field: "rate", text: "Enter the interest rate as a percentage, such as 9.5." });
  // A term of less than half a month has no monthly payment.
  if (term === undefined || Math.round(term * 12) < 1 || term > 40) out.push({ field: "term", text: "Enter the term in years." });
  if (form.otherMonthly.trim() !== "" && notNegative(form.otherMonthly) === undefined) {
    out.push({ field: "otherMonthly", text: "Other business loan payments: enter the monthly amount, or leave the box empty." });
  }
  return out;
}

/** The result. Null while a box still has a problem. */
export function calculate(form: BorrowForm): BorrowResult | null {
  if (problems(form).length > 0) return null;
  const cashAvailable = typedAmount(form.cash) as number;
  const otherAnnualPayments = (notNegative(form.otherMonthly) ?? 0) * 12;
  const annualRatePercent = notNegative(form.rate)!;
  const termYears = notNegative(form.term)!;

  // One year, with nothing for the household, the same as the coverage calculator.
  const check = (amount: number) =>
    runCheck({
      loan: { amount, annualRatePercent, termYears },
      years: [{ year: 0, cashAvailable, ownerWages: 0, personalIncomeTax: 0 }],
      livingCosts: 0,
      continuingBusinessDebtAnnualPayments: otherAnnualPayments,
      householdDebtAnnualPayments: 0,
    });

  // The largest loans do not depend on the loan asked for, so the check is first run with no new loan.
  const largest = check(0).largestLoan;
  const ceiling = (amount: number, bar: (c: ReturnType<typeof check>) => number): Ceiling => {
    const withLoan = check(amount);
    return {
      bar: bar(withLoan),
      amount,
      monthlyPayment: withLoan.newLoanMonthlyPayment,
      annualPayments: withLoan.newLoanAnnualPayments,
      coverage: withLoan.years[0]!.businessCoverage,
    };
  };

  const atBankTarget = ceiling(largest.atBankTarget, (c) => c.bankTarget);
  const paymentsAtBankTarget = cashAvailable / atBankTarget.bar;
  return {
    cashAvailable,
    otherAnnualPayments,
    atBankTarget,
    // SBA's bar depends on the size of the loan: the check gives the bar for a loan of exactly this amount.
    atSbaMinimum: ceiling(largest.atSbaMinimum, (c) => c.sbaMinimum),
    paymentsAtBankTarget,
    monthlyRoomAtBankTarget: (paymentsAtBankTarget - otherAnnualPayments) / 12,
  };
}

/** The line under the main figure. It says what the figure is, and never that a lender will lend it. */
export function bankTargetLine(ceiling: Ceiling): { text: string; tone: "none" | "bad" } {
  if (ceiling.amount === 0) return { text: `At this rate and term, this cash does not support a new loan at ${times(ceiling.bar)}.`, tone: "bad" };
  return { text: `Keeps coverage at ${times(ceiling.bar)}, a common bank target. Payments of ${dollars(ceiling.monthlyPayment)} a month.`, tone: "none" };
}

/** The largest loan at the SBA minimum, with its payment. */
export function sbaMinimumLine(ceiling: Ceiling): string {
  if (ceiling.amount === 0) return "No new loan";
  return `${dollars(ceiling.amount)}, at ${dollars(ceiling.monthlyPayment)} a month`;
}
