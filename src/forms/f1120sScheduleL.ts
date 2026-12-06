/**
 * Form 1120-S, Schedule L (balance sheet): finds total assets and the liability lines when the return is saved
 * with form fields. Each row has four amount columns. The second is the beginning of the year and the fourth,
 * the one furthest right, is the end of the year.
 *
 * Total liabilities is not a line on the form. It is the liability lines added together.
 */

import { readAmount, rowText, type PageContent } from "../readers/page";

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

export interface F1120SScheduleL {
  rows: Partial<Record<ScheduleLRow, YearEnds>>;
  /** The liability lines added together. Null when none of them holds an amount. */
  totalLiabilities: YearEnds;
  /** Rows that could not be found or read, so the user is asked to type them. */
  missing: ScheduleLRow[];
}

/** True when the page's printed text says it holds Schedule L. */
export function isF1120SScheduleL(page: PageContent): boolean {
  const all = page.texts.map((t) => t.text).join(" ");
  return /Schedule L/.test(all) && /Balance Sheets per Books/i.test(all);
}

export function readF1120SScheduleL(page: PageContent): F1120SScheduleL {
  const labelled = page.fields.map((field) => ({ field, text: rowText(page, field) }));
  const rows: Partial<Record<ScheduleLRow, YearEnds>> = {};
  const missing: ScheduleLRow[] = [];

  for (const name of Object.keys(ROWS) as ScheduleLRow[]) {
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
