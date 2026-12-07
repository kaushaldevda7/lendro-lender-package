/**
 * Coverage maths: how many times the cash available covers the yearly debt payments.
 * Every amount is dollars for one year. Pure functions. Nothing is rounded here.
 */

import { paymentFactor } from "./loan";

function requireFinite(name: string, value: number): void {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new RangeError(`${name} must be a finite number`);
  }
}

function requireNotNegative(name: string, value: number): void {
  requireFinite(name, value);
  if (value < 0) {
    throw new RangeError(`${name} must not be negative`);
  }
}

export interface BusinessCoverageInputs {
  /** Cash the business has available to pay debt in the year. Can be negative in a loss year. */
  cashAvailable: number;
  /** Yearly payments on the new loan. */
  newLoanAnnualPayments: number;
  /** Yearly payments on business debts that stay in place after the new loan. Default 0. */
  continuingBusinessDebtAnnualPayments?: number;
}

/** Yearly payments on all business debt, the new loan included. */
export function businessDebtPayments(inputs: BusinessCoverageInputs): number {
  const continuing = inputs.continuingBusinessDebtAnnualPayments ?? 0;
  requireNotNegative("newLoanAnnualPayments", inputs.newLoanAnnualPayments);
  requireNotNegative("continuingBusinessDebtAnnualPayments", continuing);
  return inputs.newLoanAnnualPayments + continuing;
}

/**
 * Business debt service coverage: cash available divided by yearly payments on all business debt.
 * Returns null when there are no payments to cover.
 */
export function businessCoverage(inputs: BusinessCoverageInputs): number | null {
  requireFinite("cashAvailable", inputs.cashAvailable);
  const payments = businessDebtPayments(inputs);
  if (payments === 0) return null;
  return inputs.cashAvailable / payments;
}

export interface GlobalCoverageInputs extends BusinessCoverageInputs {
  /** Wages the owners take from the business. Already an expense in the business figures. */
  ownerWages: number;
  /** The owners' personal income tax for the year. */
  personalIncomeTax: number;
  /** The owners' household living costs for the year. */
  livingCosts: number;
  /** Yearly payments on household debts, such as a mortgage or car loan. */
  householdDebtAnnualPayments: number;
  /** Cash another business of the owners has for debt payments in a year. Default 0. Can be negative. */
  otherBusinessCashAvailable?: number;
  /** Yearly debt payments of that other business. Default 0. */
  otherBusinessDebtAnnualPayments?: number;
}

/** Cash available with the owners' household, and any other business they own, included. */
export function globalCashAvailable(inputs: GlobalCoverageInputs): number {
  requireFinite("cashAvailable", inputs.cashAvailable);
  requireNotNegative("ownerWages", inputs.ownerWages);
  requireNotNegative("personalIncomeTax", inputs.personalIncomeTax);
  requireNotNegative("livingCosts", inputs.livingCosts);
  const otherBusiness = inputs.otherBusinessCashAvailable ?? 0;
  requireFinite("otherBusinessCashAvailable", otherBusiness);
  return inputs.cashAvailable + inputs.ownerWages - inputs.personalIncomeTax - inputs.livingCosts + otherBusiness;
}

/**
 * Global coverage: cash available with the household included, divided by all yearly debt payments,
 * business and household. Returns null when there are no payments to cover.
 */
export function globalCoverage(inputs: GlobalCoverageInputs): number | null {
  requireNotNegative("householdDebtAnnualPayments", inputs.householdDebtAnnualPayments);
  const otherBusinessDebt = inputs.otherBusinessDebtAnnualPayments ?? 0;
  requireNotNegative("otherBusinessDebtAnnualPayments", otherBusinessDebt);
  const payments = businessDebtPayments(inputs) + inputs.householdDebtAnnualPayments + otherBusinessDebt;
  if (payments === 0) return null;
  return globalCashAvailable(inputs) / payments;
}

export interface LargestLoanInputs {
  /** Cash the business has available to pay debt in the year. */
  cashAvailable: number;
  /** Yearly payments on business debts that stay in place after the new loan. Default 0. */
  continuingBusinessDebtAnnualPayments?: number;
  /** The coverage the loan must keep, such as 1.25. */
  minimumCoverage: number;
  /** Yearly interest rate as a percentage. */
  annualRatePercent: number;
  /** Term in years. */
  termYears: number;
  /** Round the answer down to a multiple of this many dollars. Default 10,000. Use 0 for no rounding. */
  roundDownTo?: number;
}

/**
 * The largest loan whose payments keep business coverage at or above the minimum.
 * Returns 0 when the cash available cannot support any new loan.
 */
export function largestLoan(inputs: LargestLoanInputs): number {
  requireFinite("cashAvailable", inputs.cashAvailable);
  requireFinite("minimumCoverage", inputs.minimumCoverage);
  if (inputs.minimumCoverage <= 0) {
    throw new RangeError("minimumCoverage must be greater than zero");
  }
  const continuing = inputs.continuingBusinessDebtAnnualPayments ?? 0;
  requireNotNegative("continuingBusinessDebtAnnualPayments", continuing);
  const step = inputs.roundDownTo ?? 10_000;
  requireNotNegative("roundDownTo", step);

  const factor = paymentFactor(inputs.annualRatePercent, inputs.termYears);
  if (factor === 0) return 0;

  const roomForNewLoanPayments = inputs.cashAvailable / inputs.minimumCoverage - continuing;
  if (roomForNewLoanPayments <= 0) return 0;

  const exact = roomForNewLoanPayments / 12 / factor;
  return step > 0 ? Math.floor(exact / step) * step : exact;
}
