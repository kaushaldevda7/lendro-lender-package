/**
 * From what was read off the returns to the one year of figures the check works with.
 *
 * Every figure keeps its "not known" state: a line that could not be read is null here, never zero, and is listed
 * so the owner can type it. The check is only run once nothing is left to ask.
 */

import { cashAvailableFromCCorporationReturn, cashAvailableFromReturn } from "../engine/cashAvailable";
import type { YearFigures } from "../engine/check";
import type { F1040, ScheduleC } from "./f1040";
import type { F1120Page1 } from "./f1120";
import type { F1120SPage1 } from "./f1120s";

export type BusinessKind = "S corporation" | "C corporation" | "partnership" | "sole proprietor";

export interface YearFromReturns {
  businessKind: BusinessKind;
  year: number | null;
  grossReceipts: number | null;
  /** Cash the business had available to pay debt. */
  cashAvailable: number | null;
  /** What the owners took in wages. */
  ownerWages: number | null;
  /** The owners' personal income tax. Comes from Form 1040, or is typed in. */
  personalIncomeTax: number | null;
  /** In plain words, what is still not known. */
  toAsk: string[];
}

function amount(line: { amount: number | null } | undefined): number | null {
  return line ? line.amount : null;
}

function finish(partial: Omit<YearFromReturns, "toAsk">): YearFromReturns {
  const toAsk: string[] = [];
  if (partial.year === null) toAsk.push("the tax year");
  if (partial.cashAvailable === null) toAsk.push("the business's income, depreciation and interest");
  if (partial.ownerWages === null) toAsk.push("the owners' wages");
  if (partial.personalIncomeTax === null) toAsk.push("the owners' personal income tax");
  return { ...partial, toAsk };
}

/** An S corporation: income, depreciation and interest from page 1; the owners' wages are officer compensation. */
export function yearFromSCorporation(page1: F1120SPage1, personal: F1040 | null): YearFromReturns {
  return finish({
    businessKind: "S corporation",
    year: page1.taxYear,
    grossReceipts: amount(page1.lines.grossReceipts),
    cashAvailable: cashAvailableFromReturn({
      businessIncome: amount(page1.lines.ordinaryBusinessIncome),
      depreciation: amount(page1.lines.depreciation),
      interest: amount(page1.lines.interest),
    }),
    ownerWages: amount(page1.lines.officerCompensation),
    personalIncomeTax: personal ? amount(personal.lines.totalTax) : null,
  });
}

/** A C corporation: the same, less the income tax the corporation itself paid. */
export function yearFromCCorporation(page1: F1120Page1, personal: F1040 | null): YearFromReturns {
  return finish({
    businessKind: "C corporation",
    year: page1.taxYear,
    grossReceipts: amount(page1.lines.grossReceipts),
    cashAvailable: cashAvailableFromCCorporationReturn({
      businessIncome: amount(page1.lines.taxableIncomeBeforeLossDeduction),
      depreciation: amount(page1.lines.depreciation),
      interest: amount(page1.lines.interest),
      incomeTax: amount(page1.lines.totalTax),
    }),
    ownerWages: amount(page1.lines.officerCompensation),
    personalIncomeTax: personal ? amount(personal.lines.totalTax) : null,
  });
}

/**
 * A sole proprietor: the business is Schedule C. The owner takes no wage from it, because the profit is the
 * owner's pay, so the household's wages from Form 1040 (a second job, a spouse's job) are what is counted.
 * An interest or depreciation box left empty on Schedule C means there was none.
 */
export function yearFromSoleProprietor(business: ScheduleC, personal: F1040 | null): YearFromReturns {
  const found = (name: "depreciation" | "mortgageInterest" | "otherInterest"): number | null =>
    business.missing.includes(name) ? null : (amount(business.lines[name]) ?? 0);
  const mortgage = found("mortgageInterest");
  const other = found("otherInterest");
  return finish({
    businessKind: "sole proprietor",
    year: business.taxYear ?? personal?.taxYear ?? null,
    grossReceipts: amount(business.lines.grossReceipts),
    cashAvailable: cashAvailableFromReturn({
      businessIncome: amount(business.lines.netProfit),
      depreciation: found("depreciation"),
      interest: mortgage === null || other === null ? null : mortgage + other,
    }),
    ownerWages: personal ? amount(personal.lines.wages) : null,
    personalIncomeTax: personal ? amount(personal.lines.totalTax) : null,
  });
}

/** The year in the shape the check takes. Null until nothing is left to ask. */
export function toYearFigures(year: YearFromReturns): YearFigures | null {
  if (year.year === null || year.cashAvailable === null || year.ownerWages === null || year.personalIncomeTax === null) {
    return null;
  }
  return {
    year: year.year,
    cashAvailable: year.cashAvailable,
    ownerWages: year.ownerWages,
    personalIncomeTax: year.personalIncomeTax,
  };
}
