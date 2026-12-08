/**
 * Form 4562, Depreciation and Amortization: its total line, used only as a cross-check.
 *
 * A business return carries depreciation on its own page 1, and Form 4562 shows how it was worked out. The two
 * can differ for good reasons (some depreciation is claimed elsewhere on the return), so a difference is shown to
 * the owner and never changes a number.
 */

import type { PageContent } from "../readers/page";
import { readCells, type CellRule } from "./cells";
import type { FoundLine } from "./lines";

const RULES: Record<"total", CellRule> = {
  total: { labels: ["22"], words: /Add amounts from line 12, lines 14 through 17/i },
};

export interface F4562 {
  taxYear: number | null;
  /** Line 22, the total. Null when the line is empty or could not be read. */
  total: FoundLine<"4562"> | null;
}

function allText(page: PageContent): string {
  return page.texts.map((t) => t.text).join(" ");
}

/** True for any page of Form 4562. */
export function isF4562Page(page: PageContent): boolean {
  const all = allText(page);
  return /Form 4562 \(20\d\d\)/.test(all) || (/Depreciation and Amortization/.test(all) && /Information on Listed Property/.test(all));
}

/**
 * Every Form 4562 in a file. A return can hold several, one for each business or activity, and each one starts
 * on its own first page.
 */
export function readF4562s(pages: readonly PageContent[]): F4562[] {
  const forms: PageContent[][] = [];
  for (const page of pages) {
    if (!isF4562Page(page)) continue;
    const firstPage = /Depreciation and Amortization/.test(allText(page)) && /Election To Expense Certain Property/i.test(allText(page));
    if (firstPage || forms.length === 0) forms.push([page]);
    else forms[forms.length - 1]!.push(page);
  }
  return forms.map((own) => {
    const year = /Form 4562 \((20\d\d)\)/.exec(own.map(allText).join(" "));
    const found = readCells(own, RULES, "4562");
    const line = found.lines.total;
    return { taxYear: year ? Number(year[1]) : null, total: line && line.amount !== null ? line : null };
  });
}
