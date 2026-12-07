/**
 * Form 1120-S, page 1: finds the lines the check needs when the return is saved with form fields.
 *
 * A line is found by the words printed on its row, not by the field's internal name and not by the line number,
 * so the same rule keeps working when a tax program renames fields or the IRS renumbers lines.
 */

import { readAmount, rowText, type PageContent, type PageField } from "../readers/page";
import { amountAfterWords, amountAtEndOfRow, findRow } from "../readers/textRows";

export type F1120SLine =
  | "grossReceipts"
  | "officerCompensation"
  | "interest"
  | "depreciation"
  | "ordinaryBusinessIncome";

interface LineRule {
  /** Words that appear on the line's row. */
  rowHas: RegExp;
  /** Which field on that row holds the amount. */
  pick: "leftmost" | "rightmost";
  /** The line as printed on the 2025 form, for showing the source. */
  printedLine: string;
}

const RULES: Record<F1120SLine, LineRule> = {
  grossReceipts: { rowHas: /Gross receipts or sales/i, pick: "leftmost", printedLine: "1a" },
  officerCompensation: { rowHas: /Compensation of officers/i, pick: "rightmost", printedLine: "7" },
  interest: { rowHas: /\bInterest \(see instructions\)/i, pick: "rightmost", printedLine: "13" },
  depreciation: { rowHas: /Depreciation from Form 4562/i, pick: "rightmost", printedLine: "14" },
  ordinaryBusinessIncome: { rowHas: /Ordinary business income \(loss\)/i, pick: "rightmost", printedLine: "22" },
};

export interface FoundLine {
  /** The amount. Null when the field is empty. */
  amount: number | null;
  /** Where it came from, for the Review step. */
  /** fieldName is empty when the value was read from text printed on the page. */
  source: { form: "1120-S"; pageNumber: number; printedLine: string; fieldName: string; rowText: string };
}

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

function taxYear(page: PageContent): number | null {
  const all = page.texts.map((t) => t.text).join(" ");
  const match = /For calendar year (20\d\d)/.exec(all);
  return match ? Number(match[1]) : null;
}

/** The same lines, for a page with no form fields: the typed values are text printed on the page. */
function readPrintedPage1(page: PageContent): F1120SPage1 {
  const lines: Partial<Record<F1120SLine, FoundLine>> = {};
  const missing: F1120SLine[] = [];
  for (const name of Object.keys(RULES) as F1120SLine[]) {
    const rule = RULES[name];
    const row = findRow(page, rule.rowHas);
    const amount = row ? (rule.pick === "leftmost" ? amountAfterWords(row) : amountAtEndOfRow(row)) : undefined;
    if (!row || amount === undefined) {
      missing.push(name);
      continue;
    }
    lines[name] = {
      amount,
      source: { form: "1120-S", pageNumber: page.pageNumber, printedLine: rule.printedLine, fieldName: "", rowText: row.text },
    };
  }
  return { taxYear: taxYear(page), lines, missing };
}

export function readF1120SPage1(page: PageContent): F1120SPage1 {
  if (page.fields.length === 0) return readPrintedPage1(page);
  const rows = page.fields.map((field) => ({ field, text: rowText(page, field) }));
  const lines: Partial<Record<F1120SLine, FoundLine>> = {};
  const missing: F1120SLine[] = [];

  for (const name of Object.keys(RULES) as F1120SLine[]) {
    const rule = RULES[name];
    const onRow = rows.filter((row) => rule.rowHas.test(row.text));
    if (onRow.length === 0) {
      missing.push(name);
      continue;
    }
    const byLeft = (a: { field: PageField }, b: { field: PageField }) => a.field.left - b.field.left;
    const sorted = [...onRow].sort(byLeft);
    const chosen = rule.pick === "leftmost" ? sorted[0]! : sorted[sorted.length - 1]!;
    const amount = readAmount(chosen.field.value);
    if (amount === undefined) {
      missing.push(name);
      continue;
    }
    lines[name] = {
      amount,
      source: {
        form: "1120-S",
        pageNumber: page.pageNumber,
        printedLine: rule.printedLine,
        fieldName: chosen.field.name,
        rowText: chosen.text,
      },
    };
  }

  return { taxYear: taxYear(page), lines, missing };
}
