/**
 * The Loan step's typed answers, and how they become the check's inputs. Pure, so it is tested without a browser.
 * Boxes hold text exactly as typed; a box that is empty or not a number is never counted as zero silently.
 */

import type { CheckInputs, YearFigures } from "../engine/check";
import { typedAmount } from "./review";

export interface ExistingLoan {
  name: string;
  /** Monthly payment, as typed. */
  pay: string;
  /** True when the new loan pays this one off. */
  paidOff: boolean;
  /** True for a business loan, false for a household one. */
  business: boolean;
}

export interface LoanForm {
  /** The business's name, for the package. The check does not need it. */
  businessName: string;
  amount: string;
  rate: string;
  term: string;
  purpose: string;
  loans: ExistingLoan[];
  /** Household living costs for a year. */
  living: string;
  /** This year so far, from the owner's bookkeeping. Kept for the package; the check does not use it. */
  soFar: { through: string; sales: string; profit: string; depreciation: string; interest: string; owns: string; owes: string };
  /** Another business the owner holds 20% or more of. */
  other: { has: boolean; name: string; cash: string; debt: string };
}

export const EMPTY_FORM: LoanForm = {
  businessName: "",
  amount: "",
  rate: "",
  term: "",
  purpose: "",
  loans: [],
  // The approved design's starting estimate, confirmed by KD on 7 December 2026. The step tells the user to replace it with their own figure.
  living: "36,000",
  soFar: { through: "", sales: "", profit: "", depreciation: "", interest: "", owns: "", owes: "" },
  other: { has: false, name: "", cash: "", debt: "" },
};

/** The sample company's answers, used with the sample files. Made up, as in the approved design. */
export const SAMPLE_FORM: LoanForm = {
  businessName: "Harbor Street Bakery LLC",
  amount: "1,000,000",
  rate: "9.5",
  term: "10",
  purpose: "Refinance the equipment loan and add a second production line",
  loans: [
    { name: "Equipment loan", pay: "2,150", paidOff: true, business: true },
    { name: "Home mortgage", pay: "2,400", paidOff: false, business: false },
    { name: "Car loan", pay: "800", paidOff: false, business: false },
  ],
  living: "36,000",
  soFar: { through: "October 2026", sales: "1,214,000", profit: "158,300", depreciation: "34,600", interest: "18,900", owns: "634,900", owes: "287,400" },
  other: { has: false, name: "", cash: "", debt: "" },
};

/** A typed amount that must be zero or more. Undefined when the box does not hold one. */
function notNegative(text: string): number | undefined {
  const value = typedAmount(text);
  return value === null || value === undefined || value < 0 ? undefined : value;
}

/** Monthly payments that stay in place after the new loan, for the business or for the household. */
export function paymentsKept(form: LoanForm, business: boolean): number {
  return form.loans
    .filter((loan) => !loan.paidOff && loan.business === business)
    .reduce((sum, loan) => sum + (notNegative(loan.pay) ?? 0), 0);
}

/** In plain words, what is still wrong or missing on the Loan step. Empty when the check can run. */
export function loanProblems(form: LoanForm): string[] {
  const problems: string[] = [];
  const amount = notNegative(form.amount);
  const rate = notNegative(form.rate);
  const term = notNegative(form.term);
  if (amount === undefined || amount === 0) problems.push("Enter the loan amount.");
  if (rate === undefined || rate > 40) problems.push("Enter the interest rate as a percentage, such as 9.5.");
  if (term === undefined || term === 0 || term > 40) problems.push("Enter the term in years.");
  form.loans.forEach((loan, i) => {
    if (loan.pay.trim() !== "" && notNegative(loan.pay) === undefined) problems.push(`Loan ${i + 1}: the monthly payment is not a number.`);
    if (loan.pay.trim() === "" && loan.name.trim() !== "") problems.push(`Loan ${i + 1}: enter the monthly payment.`);
  });
  if (notNegative(form.living) === undefined) problems.push("Enter your household's living costs for a year.");
  if (form.other.has) {
    if (typedAmount(form.other.cash) === null || typedAmount(form.other.cash) === undefined) problems.push("Other business: enter the cash it has for debt payments in a year.");
    if (notNegative(form.other.debt) === undefined) problems.push("Other business: enter its debt payments for a year.");
  }
  return problems;
}

/** The check's inputs. Null while the Loan step still has a problem. */
export function checkInputs(form: LoanForm, years: readonly YearFigures[]): CheckInputs | null {
  if (loanProblems(form).length > 0) return null;
  const inputs: CheckInputs = {
    loan: { amount: notNegative(form.amount)!, annualRatePercent: notNegative(form.rate)!, termYears: notNegative(form.term)! },
    years,
    livingCosts: notNegative(form.living)!,
    continuingBusinessDebtAnnualPayments: paymentsKept(form, true) * 12,
    householdDebtAnnualPayments: paymentsKept(form, false) * 12,
  };
  if (form.other.has) {
    inputs.otherBusiness = { cashAvailable: typedAmount(form.other.cash)!, debtAnnualPayments: notNegative(form.other.debt)! };
  }
  return inputs;
}
