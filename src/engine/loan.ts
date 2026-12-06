/**
 * Loan payment maths for a loan repaid in level monthly payments.
 * Pure functions. Nothing is rounded here: round only when a number is shown.
 */

export interface LoanTerms {
  /** Amount borrowed, in dollars. */
  amount: number;
  /** Yearly interest rate as a percentage. 9.5 means 9.5%. */
  annualRatePercent: number;
  /** Term in years. Part years are allowed, such as 7.5. */
  termYears: number;
}

function requireNotNegative(name: string, value: number): void {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new RangeError(`${name} must be a finite number`);
  }
  if (value < 0) {
    throw new RangeError(`${name} must not be negative`);
  }
}

/** Number of monthly payments in the term. */
export function paymentCount(termYears: number): number {
  requireNotNegative("termYears", termYears);
  return Math.round(termYears * 12);
}

/**
 * Monthly payment for each dollar borrowed.
 * Returns 0 when the term has no payments.
 */
export function paymentFactor(annualRatePercent: number, termYears: number): number {
  requireNotNegative("annualRatePercent", annualRatePercent);
  const payments = paymentCount(termYears);
  if (payments === 0) return 0;
  const monthlyRate = annualRatePercent / 100 / 12;
  if (monthlyRate === 0) return 1 / payments;
  return monthlyRate / (1 - Math.pow(1 + monthlyRate, -payments));
}

/** The level monthly payment, in dollars. */
export function monthlyPayment(terms: LoanTerms): number {
  requireNotNegative("amount", terms.amount);
  return terms.amount * paymentFactor(terms.annualRatePercent, terms.termYears);
}

/** Twelve monthly payments, in dollars. */
export function annualPayments(terms: LoanTerms): number {
  return monthlyPayment(terms) * 12;
}
