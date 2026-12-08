/**
 * Form 1120, the return of a C corporation: the lines the check needs from page 1, and the balance sheet.
 *
 * A C corporation pays its own income tax, so the tax on line 31 is read as well. It is money that left the
 * business and cannot pay a loan.
 */

import type { PageContent } from "../readers/page";
import { calendarYear, linesToAsk, readLines, type FoundLine, type LineRule } from "./lines";
import { isScheduleL, readScheduleL, type ScheduleL } from "./scheduleL";

export type F1120Line =
  | "grossReceipts"
  | "officerCompensation"
  | "interest"
  | "depreciation"
  | "taxableIncomeBeforeLossDeduction"
  | "totalTax";

const RULES: Record<F1120Line, LineRule> = {
  grossReceipts: { rowHas: /Gross receipts or sales/i, pick: "rightmost", printedLine: "1a" },
  officerCompensation: { rowHas: /Compensation of officers/i, pick: "rightmost", printedLine: "12" },
  interest: { rowHas: /\bInterest \(see instructions\)/i, pick: "rightmost", printedLine: "18" },
  depreciation: { rowHas: /Depreciation from Form 4562/i, pick: "rightmost", printedLine: "20" },
  taxableIncomeBeforeLossDeduction: {
    rowHas: /Taxable income before net operating loss deduction/i,
    pick: "rightmost",
    printedLine: "28",
  },
  totalTax: { rowHas: /\bTotal tax\b/i, pick: "rightmost", printedLine: "31" },
};

export interface F1120Page1 {
  taxYear: number | null;
  lines: Partial<Record<F1120Line, FoundLine<"1120">>>;
  missing: F1120Line[];
}

/** True when the page's printed text says it is page 1 of Form 1120, and not of Form 1120-S. */
export function isF1120Page1(page: PageContent): boolean {
  const all = page.texts.map((t) => t.text).join(" ");
  return /U\.S\. Corporation Income Tax Return/i.test(all) && !/Income Tax Return for an S Corporation/i.test(all);
}

export function readF1120Page1(page: PageContent): F1120Page1 {
  return { taxYear: calendarYear(page), ...readLines(page, RULES, "1120") };
}

export interface F1120Return {
  /** Page 1 of the return. Null when the file does not hold it. */
  page1: F1120Page1 | null;
  /** The balance sheet. Null when the file does not hold it. */
  scheduleL: ScheduleL | null;
  /** In plain words, what the owner still has to type or add. Empty when everything was found. */
  toAsk: string[];
}

export function isF1120File(pages: readonly PageContent[]): boolean {
  return pages.some(isF1120Page1);
}

export function readF1120Return(pages: readonly PageContent[]): F1120Return {
  const firstAt = pages.findIndex(isF1120Page1);
  const first = pages[firstAt];
  // The balance sheet follows page 1 of its return. One printed before it belongs to something else, such as a
  // state return saved in the same file.
  const balance = pages.find((page, at) => at > firstAt && isScheduleL(page));
  const page1 = first ? readF1120Page1(first) : null;
  const scheduleL = balance ? readScheduleL(balance) : null;

  const toAsk: string[] = [];
  if (!page1) toAsk.push("page 1 of Form 1120");
  else toAsk.push(...linesToAsk(page1));
  if (!scheduleL) toAsk.push("the balance sheet (Schedule L)");
  else {
    for (const row of scheduleL.missing) toAsk.push(`balance sheet: ${row}`);
    if (scheduleL.rows.totalAssets?.endOfYear === null) toAsk.push("balance sheet: totalAssets");
  }
  return { page1, scheduleL, toAsk };
}
