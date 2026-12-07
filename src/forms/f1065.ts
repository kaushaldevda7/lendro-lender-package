/**
 * Form 1065, the return of a partnership: the lines the check needs from page 1.
 *
 * A partnership pays its partners for their work as guaranteed payments (line 10), which is the nearest thing to
 * an owner's wage. Depreciation is line 16c: the amount taken on page 1, after the part already counted in cost
 * of goods sold (16b) is taken off.
 */

import type { PageContent } from "../readers/page";
import { amountInRun, findRow, isClearAmount, looksLikeLineLabel } from "../readers/textRows";
import { calendarYear, readLines, type FoundLine, type LineRule } from "./lines";

export type F1065Line = "grossReceipts" | "guaranteedPayments" | "interest" | "depreciation" | "ordinaryBusinessIncome";

const DEPRECIATION_ROW = /Less depreciation reported on Form 1125-A/i;

const RULES: Record<F1065Line, LineRule> = {
  grossReceipts: { rowHas: /Gross receipts or sales/i, pick: "leftmost", printedLine: "1a" },
  guaranteedPayments: { rowHas: /Guaranteed payments to partners/i, pick: "rightmost", printedLine: "10" },
  interest: { rowHas: /\bInterest \(see instructions\)/i, pick: "rightmost", printedLine: "15" },
  depreciation: { rowHas: DEPRECIATION_ROW, pick: "rightmost", printedLine: "16c" },
  ordinaryBusinessIncome: { rowHas: /Ordinary business income \(loss\)/i, pick: "rightmost", printedLine: "23" },
};

export interface F1065Page1 {
  taxYear: number | null;
  lines: Partial<Record<F1065Line, FoundLine<"1065">>>;
  /** Lines that could not be found or read, so the user is asked to type them. */
  missing: F1065Line[];
}

/** True when the page's printed text says it is page 1 of Form 1065. */
export function isF1065Page1(page: PageContent): boolean {
  const all = page.texts.map((t) => t.text).join(" ");
  return /U\.S\. Return of Partnership Income/i.test(all) && /Gross receipts or sales/i.test(all);
}

/**
 * Line 16c on a page with no form fields. Its row holds two amounts, 16b and then 16c, each after its own
 * printed label, so only what is printed after the "16c" label is read.
 * Null is an empty line. Undefined means the row is there but cannot be read safely.
 */
function printedDepreciation(page: PageContent): { amount: number | null | undefined; text: string } | undefined {
  const row = findRow(page, DEPRECIATION_ROW);
  if (!row) return undefined;
  const labelAt = row.pieces.findIndex((p, i) => i > row.wordsEndAt && p.text.trim() === "16c");
  if (labelAt < 0) return { amount: undefined, text: row.text };
  const run = row.pieces.slice(labelAt);
  if (run.some((p) => !looksLikeLineLabel(p.text) && !isClearAmount(p.text))) return { amount: undefined, text: row.text };
  return { amount: amountInRun(run), text: row.text };
}

export function readF1065Page1(page: PageContent): F1065Page1 {
  const found = readLines(page, RULES, "1065");
  if (page.fields.length === 0) {
    const depreciation = printedDepreciation(page);
    delete found.lines.depreciation;
    found.missing = found.missing.filter((name) => name !== "depreciation");
    if (!depreciation || depreciation.amount === undefined) found.missing.push("depreciation");
    else {
      found.lines.depreciation = {
        amount: depreciation.amount,
        source: { form: "1065", pageNumber: page.pageNumber, printedLine: "16c", fieldName: "", rowText: depreciation.text },
      };
    }
  }
  return { taxYear: calendarYear(page), ...found };
}
