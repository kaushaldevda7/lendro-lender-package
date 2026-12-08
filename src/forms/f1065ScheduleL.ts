/**
 * Schedule L (balance sheet) of Form 1065: total assets and the liability lines.
 *
 * It is printed like the balance sheet of Forms 1120-S and 1120, with four amount columns on each row, but its
 * liability lines are a partnership's: loans from partners instead of loans from shareholders, and a line for
 * nonrecourse loans. So it has its own list of rows. The second column is the beginning of the year and the
 * fourth, the one furthest right, is the end of the year.
 *
 * Total liabilities is not a line on the form. It is the liability lines added together. Partners' capital is
 * not a liability and is left out.
 */

import { readAmount, rowText, type PageContent } from "../readers/page";
import { findRow, isClearAmount, looksLikeLineLabel } from "../readers/textRows";
import type { YearEnds } from "./scheduleL";

const ROWS = {
  totalAssets: /\bTotal assets\b/i,
  accountsPayable: /\bAccounts payable\b/i,
  debtDueWithinOneYear: /payable in less than 1 year/i,
  otherCurrentLiabilities: /\bOther current liabilities\b/i,
  nonrecourseLoans: /\bAll nonrecourse loans\b/i,
  loansFromPartners: /\bLoans from partners\b/i,
  debtDueAfterOneYear: /payable in 1 year or more/i,
  otherLiabilities: /\bOther liabilities\b/i,
} as const;

export type F1065ScheduleLRow = keyof typeof ROWS;

const LIABILITY_ROWS = (Object.keys(ROWS) as F1065ScheduleLRow[]).filter((name) => name !== "totalAssets");

export interface F1065ScheduleL {
  rows: Partial<Record<F1065ScheduleLRow, YearEnds>>;
  /** The liability lines added together. Null when none of them holds an amount, or when any of them could not be read. */
  totalLiabilities: YearEnds;
  /** Rows that could not be found or read, so the user is asked to type them. */
  missing: F1065ScheduleLRow[];
}

/** True when the page's printed text says it holds the balance sheet of a partnership return. */
export function isF1065ScheduleL(page: PageContent): boolean {
  const all = page.texts.map((t) => t.text).join(" ");
  return /Schedule L/.test(all) && /Balance Sheets per Books/i.test(all) && /Partners.\s*capital accounts/i.test(all);
}

/**
 * One row of a balance sheet with no form fields. The amounts are told apart by the column they are printed under:
 * left of the "End of tax year" heading is the beginning of the year, under it is the end.
 */
function printedRow(page: PageContent, words: RegExp): YearEnds | undefined {
  const row = findRow(page, words);
  const endHeading = page.texts.find((t) => /^End of tax year/i.test(t.text.trim()));
  if (!row || !endHeading) return undefined;
  const after = row.pieces.slice(row.wordsEndAt + 1);
  // Anything that is not clearly an amount, a short number included, leaves the row for the owner to type.
  if (after.some((p) => !isClearAmount(p.text) || looksLikeLineLabel(p.text))) return undefined;
  const split = endHeading.x - 50;
  const beginning = after.filter((p) => p.x < split);
  const end = after.filter((p) => p.x >= split);
  if (beginning.length > 1 || end.length > 1) return undefined;
  return {
    beginningOfYear: beginning[0] ? (readAmount(beginning[0].text) ?? null) : null,
    endOfYear: end[0] ? (readAmount(end[0].text) ?? null) : null,
  };
}

export function readF1065ScheduleL(page: PageContent): F1065ScheduleL {
  const printed = page.fields.length === 0;
  const labelled = page.fields.map((field) => ({ field, text: rowText(page, field) }));
  const rows: Partial<Record<F1065ScheduleLRow, YearEnds>> = {};
  const missing: F1065ScheduleLRow[] = [];

  for (const name of Object.keys(ROWS) as F1065ScheduleLRow[]) {
    if (printed) {
      const row = printedRow(page, ROWS[name]);
      if (row) rows[name] = row;
      else missing.push(name);
      continue;
    }
    const onRow = labelled.filter((row) => ROWS[name].test(row.text)).sort((a, b) => a.field.left - b.field.left);
    const beginning = onRow.length === 4 ? readAmount(onRow[1]!.field.value) : undefined;
    const end = onRow.length === 4 ? readAmount(onRow[3]!.field.value) : undefined;
    if (beginning === undefined || end === undefined) missing.push(name);
    else rows[name] = { beginningOfYear: beginning, endOfYear: end };
  }

  const total = (pick: (row: YearEnds) => number | null): number | null => {
    // A total with a line left out would look like a real figure, so there is none until every line is read.
    if (LIABILITY_ROWS.some((name) => missing.includes(name))) return null;
    const amounts = LIABILITY_ROWS.flatMap((name) => {
      const row = rows[name];
      const amount = row ? pick(row) : null;
      return amount === null ? [] : [amount];
    });
    return amounts.length === 0 ? null : amounts.reduce((sum, amount) => sum + amount, 0);
  };

  return {
    rows,
    totalLiabilities: { beginningOfYear: total((row) => row.beginningOfYear), endOfYear: total((row) => row.endOfYear) },
    missing,
  };
}
