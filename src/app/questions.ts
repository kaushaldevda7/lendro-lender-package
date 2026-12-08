/**
 * What a lender is likely to ask, worked out from the reviewed numbers and the check's result.
 * Each line states something the numbers show. None of them predicts a decision.
 */

import type { CheckResult } from "../engine/check";
import { cashAvailable, distributions, money, valueOf, type Changes, type Review } from "./review";

const x = (value: number) => `${value.toFixed(2)}x`;

export function lenderQuestions(review: Review, changes: Changes, result: CheckResult): string[] {
  const out: string[] = [];
  const years = review.years;
  const newest = years[years.length - 1];
  const previous = years[years.length - 2];
  if (newest === undefined) return out;

  if (previous !== undefined) {
    const now = valueOf(review, changes, "grossReceipts", newest);
    const before = valueOf(review, changes, "grossReceipts", previous);
    if (now !== null && before !== null && before > 0) {
      const fall = Math.round(((before - now) / before) * 100);
      if (fall >= 1) out.push(`Sales fell ${fall}% from ${previous} to ${newest}. Be ready to explain why.`);
    }
    const cashNow = cashAvailable(review, changes, newest);
    const cashBefore = cashAvailable(review, changes, previous);
    if (cashNow !== null && cashBefore !== null && cashNow < cashBefore) {
      out.push(`Cash flow was lower in ${newest} than in ${previous}.`);
    }
  }

  for (const year of years) {
    const income = valueOf(review, changes, "businessIncome", year);
    if (income !== null && income < 0) out.push(`The business showed a loss in ${year}.`);
  }

  for (const year of years) {
    const taken = distributions(review, year);
    const income = valueOf(review, changes, "businessIncome", year);
    if (taken !== null && income !== null && taken > income && taken > 0) {
      out.push(`In ${year} the owners took out $${money(taken)}, more than the business's income of $${money(income)}.`);
    }
  }

  const interest =
    review.businessKind === "sole proprietor"
      ? (valueOf(review, changes, "mortgageInterest", newest) ?? 0) + (valueOf(review, changes, "otherInterest", newest) ?? 0)
      : (valueOf(review, changes, "interest", newest) ?? 0);
  if (interest > 0) out.push("Interest expense points to existing business debt. Have the loan statements ready.");

  const latest = result.years[0];
  if (latest && latest.businessCoverage !== null && latest.businessCoverage < result.sbaMinimum) {
    out.push(
      latest.businessCoverage < 1
        ? `Cash flow in ${latest.year} does not cover the payments. A lender will ask how the loan gets repaid.`
        : `Coverage in ${latest.year} is ${x(latest.businessCoverage)}, below the SBA minimum of ${x(result.sbaMinimum)}. A lender will ask for projections.`,
    );
  }
  if (latest && latest.globalCoverage !== null && latest.globalMeetsSbaMinimum === false) {
    out.push(`With your household included, coverage in ${latest.year} is ${x(latest.globalCoverage)}, below 1.00x.`);
  }

  out.push(...review.depreciationDifferences);

  if (years.length < 3) out.push("A lender asks for three years of returns.");

  const changed = Object.keys(changes).length;
  if (changed > 0) {
    out.push(`${changed === 1 ? "1 number was" : `${changed} numbers were`} typed or changed by you. A lender will compare ${changed === 1 ? "it" : "them"} with the returns.`);
  }
  return out;
}

/** The line under the main coverage figure. */
export function coverageStatus(result: CheckResult): { text: string; tone: "good" | "warn" | "bad" | "none" } {
  const latest = result.years[0];
  if (!latest || latest.businessCoverage === null) return { text: "There are no payments to cover.", tone: "none" };
  switch (latest.businessStanding) {
    case "meetsBankTarget":
      return { text: `Above ${x(result.bankTarget)}, a common bank target`, tone: "good" };
    case "meetsSbaMinimum":
      return { text: `Above the SBA minimum of ${x(result.sbaMinimum)}. Many banks want ${x(result.bankTarget)}.`, tone: "good" };
    case "belowSbaMinimum":
      return { text: `Below the SBA minimum of ${x(result.sbaMinimum)}. A lender will ask for projections.`, tone: "warn" };
    default:
      return { text: "Cash flow does not cover these payments.", tone: "bad" };
  }
}

/** A large dollar amount in short form, such as $1.28M or $350k. */
export function shortDollars(amount: number): string {
  if (amount >= 1_000_000) return `$${(amount / 1_000_000).toFixed(2)}M`;
  return `$${Math.round(amount / 1000).toLocaleString("en-US")}k`;
}
