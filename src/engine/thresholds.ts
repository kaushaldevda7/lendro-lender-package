/**
 * Every lending threshold the tool uses, in one place.
 *
 * Each entry carries its source and the date it was last checked, so a rule change is one edit here.
 * The quarterly upkeep check-in re-checks every entry against its source.
 *
 * These are SBA 7(a) rules for an existing business. Buying a business has separate, stricter rules
 * (SOP 50 10 8.1, Appendix 15) that are not covered here yet.
 */

export interface Threshold {
  readonly value: number;
  /** What the number means, in plain words. */
  readonly what: string;
  /** Where the number comes from. */
  readonly source: string;
  /** A copy of the source that was read, when there is one. */
  readonly readFrom?: string;
  /** The date the number was last checked against its source, as YYYY-MM-DD. */
  readonly checkedOn: string;
}

const SOP = "SBA SOP 50 10 8.1, effective 1 October 2026";
const SOP_COPY = "https://bghvaluation.com/wp-content/uploads/2026/08/SOP-50-10-8.1-effective-10.1.pdf";
const CHECKED = "2026-12-06";

export const THRESHOLDS = {
  sbaStandardMinimumCoverage: {
    value: 1.15,
    what: "Lowest business coverage SBA accepts on a standard 7(a) loan, on past or projected cash flow.",
    source: `${SOP}, Section B, Chapter 1, page 132`,
    readFrom: SOP_COPY,
    checkedOn: CHECKED,
  },
  sbaGlobalMinimumCoverage: {
    value: 1.0,
    what: "Lowest coverage SBA accepts with the owners and their other businesses included.",
    source: `${SOP}, Section B, Chapter 1, page 132`,
    readFrom: SOP_COPY,
    checkedOn: CHECKED,
  },
  sbaSmallLoanMinimumCoverage: {
    value: 1.1,
    what: "Lowest business coverage SBA accepts on a 7(a) Small loan, on past or projected cash flow.",
    source: `${SOP}, Section B, Chapter 2, page 141`,
    readFrom: SOP_COPY,
    checkedOn: CHECKED,
  },
  sbaSmallLoanLimit: {
    value: 350_000,
    what: "Largest loan, in dollars, that counts as a 7(a) Small loan.",
    source: `${SOP}, Section B, Chapter 2, page 137`,
    readFrom: SOP_COPY,
    checkedOn: CHECKED,
  },
  sbaHistoryYears: {
    value: 3,
    what: "Years of past financial information a lender uses for an existing business.",
    source: `${SOP}, Section B, Chapter 1, page 131`,
    readFrom: SOP_COPY,
    checkedOn: CHECKED,
  },
  sbaSmallLoanInterimMaxAgeDays: {
    value: 120,
    what: "Oldest a part-year statement may be, in days, when a 7(a) Small loan is submitted.",
    source: `${SOP}, Section B, Chapter 2, page 142`,
    readFrom: SOP_COPY,
    checkedOn: CHECKED,
  },
  sbaProjectionYearsWhenShort: {
    value: 2,
    what: "Years of detailed projections a lender analyses when past coverage falls short.",
    source: `${SOP}, Section B, Chapter 1, page 131`,
    readFrom: SOP_COPY,
    checkedOn: CHECKED,
  },
  commonBankTargetCoverage: {
    value: 1.25,
    what: "Coverage many lenders ask for under their own policy. Not an SBA rule.",
    source: "Common lender practice, from the operations research of 6 December 2026",
    checkedOn: CHECKED,
  },
} as const satisfies Record<string, Threshold>;

export type ThresholdName = keyof typeof THRESHOLDS;

/**
 * SBA's lowest business coverage for a 7(a) loan of this size.
 * A lender may still choose to handle a small loan under the standard rule, and may set its own higher bar.
 */
export function sbaMinimumCoverage(loanAmount: number): number {
  if (typeof loanAmount !== "number" || !Number.isFinite(loanAmount) || loanAmount < 0) {
    throw new RangeError("loanAmount must be a finite number that is not negative");
  }
  return loanAmount <= THRESHOLDS.sbaSmallLoanLimit.value
    ? THRESHOLDS.sbaSmallLoanMinimumCoverage.value
    : THRESHOLDS.sbaStandardMinimumCoverage.value;
}
