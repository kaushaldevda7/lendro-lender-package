/**
 * Form 1040, the owner's personal return, and Schedule C, the business of a sole proprietor.
 *
 * From the 1040 the check needs the household's wages, adjusted gross income and total tax.
 * From Schedule C it needs the business's receipts, depreciation, interest and net profit.
 */

import type { PageContent } from "../readers/page";
import { readCells, type CellRule } from "./cells";
import type { FoundLine } from "./lines";

function allText(page: PageContent): string {
  return page.texts.map((t) => t.text).join(" ");
}

// ---- Form 1040 ----

export type F1040Line = "wages" | "totalIncome" | "adjustedGrossIncome" | "totalTax";

const F1040_RULES: Record<F1040Line, CellRule> = {
  wages: { labels: ["1z"], words: /Add lines 1a through 1h/i },
  totalIncome: { labels: ["9"], words: /total income/i },
  // Line 11 until 2024. From 2025 it is 11a on page 1 and repeated as 11b on page 2.
  adjustedGrossIncome: { labels: ["11a", "11b", "11"], words: /adjusted gross income/i },
  // Line 24 until 2025. On the 2026 form it is 24a.
  totalTax: { labels: ["24", "24a"], words: /total tax/i },
};

/** True for page 1 or page 2 of Form 1040 or 1040-SR. */
export function isF1040Page(page: PageContent): boolean {
  const all = allText(page);
  const page1 = /U\.S\. Individual Income Tax Return|U\.S\. Income Tax Return for Seniors/i.test(all);
  const page2 = /Form 1040(-SR)? \(20\d\d\)/.test(all) && /total tax/i.test(all);
  return page1 || page2;
}

export interface F1040 {
  taxYear: number | null;
  lines: Partial<Record<F1040Line, FoundLine<"1040">>>;
  missing: F1040Line[];
}

export function readF1040(pages: readonly PageContent[]): F1040 {
  const own = pages.filter(isF1040Page);
  const year = /Dec\. 31, (20\d\d)/.exec(own.map(allText).join(" "));
  return { taxYear: year ? Number(year[1]) : null, ...readCells(own, F1040_RULES, "1040") };
}

// ---- Schedule C ----

export type ScheduleCLine = "grossReceipts" | "depreciation" | "mortgageInterest" | "otherInterest" | "netProfit";

const SCHEDULE_C_RULES: Record<ScheduleCLine, CellRule> = {
  grossReceipts: { labels: ["1"], words: /Gross receipts or sales/i },
  depreciation: { labels: ["13"], words: /Depreciation and section 179/i },
  mortgageInterest: { labels: ["16a"], words: /Mortgage \(paid to banks/i },
  otherInterest: { labels: ["16b"], words: /Interest \(see instructions\)/i },
  netProfit: { labels: ["31"], words: /Net profit or \(loss\)/i },
};

/** True for page 1 of Schedule C (Form 1040). */
export function isScheduleCPage(page: PageContent): boolean {
  const all = allText(page);
  return /SCHEDULE C\b/.test(all) && /Profit or Loss From Business/i.test(all);
}

export interface ScheduleC {
  taxYear: number | null;
  lines: Partial<Record<ScheduleCLine, FoundLine<"1040 Schedule C">>>;
  missing: ScheduleCLine[];
}

/** One result for each Schedule C in the file. An owner with two businesses files two. */
export function readScheduleCs(pages: readonly PageContent[]): ScheduleC[] {
  return pages.filter(isScheduleCPage).map((page) => {
    const year = /this business during (20\d\d)/.exec(allText(page));
    return { taxYear: year ? Number(year[1]) : null, ...readCells([page], SCHEDULE_C_RULES, "1040 Schedule C") };
  });
}

// ---- The whole file ----

export interface F1040Return {
  /** Null when the file does not hold Form 1040 itself. */
  form1040: F1040 | null;
  scheduleCs: ScheduleC[];
  /** In plain words, what the owner still has to type or add. Empty when everything was found. */
  toAsk: string[];
}

export function isF1040File(pages: readonly PageContent[]): boolean {
  return pages.some((p) => isF1040Page(p) || isScheduleCPage(p));
}

/** Interest lines on Schedule C are often left empty because there was none, so an empty one is not asked for. */
const MAY_BE_EMPTY: readonly string[] = ["mortgageInterest", "otherInterest", "depreciation"];

export function readF1040Return(pages: readonly PageContent[]): F1040Return {
  const form1040 = pages.some(isF1040Page) ? readF1040(pages) : null;
  const scheduleCs = readScheduleCs(pages);

  const toAsk: string[] = [];
  if (!form1040) toAsk.push("Form 1040");
  else {
    for (const name of form1040.missing) toAsk.push(`Form 1040: ${name}`);
    for (const [name, line] of Object.entries(form1040.lines)) if (line.amount === null) toAsk.push(`Form 1040: ${name}`);
  }
  for (const c of scheduleCs) {
    for (const name of c.missing) toAsk.push(`Schedule C: ${name}`);
    for (const [name, line] of Object.entries(c.lines)) {
      if (line.amount === null && !MAY_BE_EMPTY.includes(name)) toAsk.push(`Schedule C: ${name}`);
    }
  }
  return { form1040, scheduleCs, toAsk };
}
