/**
 * Form 1120-S, page 1: the lines the check needs.
 */

import type { PageContent } from "../readers/page";
import { calendarYear, readLines, type FoundLine as Line, type LineRule } from "./lines";

export type F1120SLine =
  | "grossReceipts"
  | "officerCompensation"
  | "interest"
  | "depreciation"
  | "ordinaryBusinessIncome";

const RULES: Record<F1120SLine, LineRule> = {
  grossReceipts: { rowHas: /Gross receipts or sales/i, pick: "leftmost", printedLine: "1a" },
  officerCompensation: { rowHas: /Compensation of officers/i, pick: "rightmost", printedLine: "7" },
  interest: { rowHas: /\bInterest \(see instructions\)/i, pick: "rightmost", printedLine: "13" },
  depreciation: { rowHas: /Depreciation from Form 4562/i, pick: "rightmost", printedLine: "14" },
  ordinaryBusinessIncome: { rowHas: /Ordinary business income \(loss\)/i, pick: "rightmost", printedLine: "22" },
};

export type FoundLine = Line<"1120-S">;

export interface F1120SPage1 {
  taxYear: number | null;
  lines: Partial<Record<F1120SLine, FoundLine>>;
  /** Lines that could not be found or read, so the user is asked to type them. */
  missing: F1120SLine[];
}

/** True when the page's printed text says it is page 1 of Form 1120-S. */
export function isF1120SPage1(page: PageContent): boolean {
  const all = page.texts.map((t) => t.text).join(" ");
  return /Form\s+1120-S\b/.test(all) && /Income Tax Return for an S Corporation/i.test(all);
}

export function readF1120SPage1(page: PageContent): F1120SPage1 {
  return { taxYear: calendarYear(page), ...readLines(page, RULES, "1120-S") };
}
