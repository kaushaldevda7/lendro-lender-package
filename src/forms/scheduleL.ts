/**
 * Schedule L (balance sheet) of Forms 1120-S and 1120, which print it the same way: finds total assets and the
 * liability lines. Each row has four amount columns. The second is the beginning of the year and the fourth,
 * the one furthest right, is the end of the year.
 *
 * Total liabilities is not a line on the form. It is the liability lines added together.
 */

import { readAmount, rowText, type PageContent } from "../readers/page";
import { findRow, isClearAmount, looksLikeLineLabel } from "../readers/textRows";

const ROWS = {
  totalAssets: /\bTotal assets\b/i,
  accountsPayable: /\bAccounts payable\b/i,
  debtDueWithinOneYear: /payable in less than 1 year/i,
  otherCurrentLiabilities: /\bOther current liabilities\b/i,
  loansFromShareholders: /\bLoans from shareholders\b/i,
  debtDueAfterOneYear: /payable in 1 year or more/i,
  otherLiabilities: /\bOther liabilities\b/i,
} as const;

export type ScheduleLRow = keyof typeof ROWS;

const LIABILITY_ROWS: ScheduleLRow[] = [
  "accountsPayable",
  "debtDueWithinOneYear",
  "otherCurrentLiabilities",
  "loansFromShareholders",
  "debtDueAfterOneYear",
  "otherLiabilities",
];

export interface YearEnds {
  beginningOfYear: number | null;
  endOfYear: number | null;
}

export interface ScheduleL {
  rows: Partial<Record<ScheduleLRow, YearEnds>>;
  /** The liability lines added together. Null when none of them holds an amount, or when any of them could not be read. */
  totalLiabilities: YearEnds;
  /** Rows that could not be found or read, so the user is asked to type them. */
  missing: ScheduleLRow[];
}

/** True when the page's printed text says it holds Schedule L. */
export function isScheduleL(page: PageContent): boolean {
  const all = page.texts.map((t) => t.text).join(" ");
  return /Schedule L/.test(all) && /Balance Sheets per Books/i.test(all);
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
  if (after.some((p) => !isClearAmount(p.text) && !looksLikeLineLabel(p.text))) return undefined;
  // A short number here cannot be told from a printed label, so the row is left for the owner to type.
  if (after.some((p) => looksLikeLineLabel(p.text))) return undefined;
  const split = endHeading.x - 50;
  const beginning = after.filter((p) => p.x < split);
  const end = after.filter((p) => p.x >= split);
  if (beginning.length > 1 || end.length > 1) return undefined;
  return {
    beginningOfYear: beginning[0] ? (readAmount(beginning[0].text) ?? null) : null,
    endOfYear: end[0] ? (readAmount(end[0].text) ?? null) : null,
  };
}

export function readScheduleL(page: PageContent): ScheduleL {
  const printed = page.fields.length === 0;
  const labelled = page.fields.map((field) => ({ field, text: rowText(page, field) }));
  const rows: Partial<Record<ScheduleLRow, YearEnds>> = {};
  const missing: ScheduleLRow[] = [];

  for (const name of Object.keys(ROWS) as ScheduleLRow[]) {
    if (printed) {
      const row = printedRow(page, ROWS[name]);
      if (row) rows[name] = row;
      else missing.push(name);
      continue;
    }
    const onRow = labelled.filter((row) => ROWS[name].test(row.text)).sort((a, b) => a.field.left - b.field.left);
    if (onRow.length !== 4) {
      missing.push(name);
      continue;
    }
    const beginning = readAmount(onRow[1]!.field.value);
    const end = readAmount(onRow[3]!.field.value);
    if (beginning === undefined || end === undefined) {
      missing.push(name);
      continue;
    }
    rows[name] = { beginningOfYear: beginning, endOfYear: end };
  }

  const total = (pick: (row: YearEnds) => number | null): number | null => {
    // A total with a line left out would look like a real figure, so there is none until every line is read.
    if (LIABILITY_ROWS.some((name) => missing.includes(name))) return null;
    const amounts = LIABILITY_ROWS.map((name) => rows[name]).flatMap((row) => {
      const amount = row ? pick(row) : null;
      return amount === null ? [] : [amount];
    });
    return amounts.length === 0 ? null : amounts.reduce((sum, amount) => sum + amount, 0);
  };

  return {
    rows,
    totalLiabilities: {
      beginningOfYear: total((row) => row.beginningOfYear),
      endOfYear: total((row) => row.endOfYear),
    },
    missing,
  };
}
