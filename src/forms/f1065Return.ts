/**
 * Form 1065, the whole file: takes every page of what the owner dropped in and returns the numbers the check
 * needs, with a list of what could not be found. A file may hold the return, its K-1s, or both.
 */

import { cashAvailableFromReturn } from "../engine/cashAvailable";
import type { PageContent } from "../readers/page";
import { isF1065Page1, readF1065Page1, type F1065Page1 } from "./f1065";
import { isF1065K1, readF1065K1, type F1065K1 } from "./f1065K1";
import { isF1065ScheduleL, readF1065ScheduleL, type F1065ScheduleL } from "./f1065ScheduleL";
import { linesToAsk } from "./lines";

export interface F1065Return {
  /** Page 1 of the return. Null when the file does not hold it. */
  page1: F1065Page1 | null;
  /** The balance sheet. Null when the file does not hold it. */
  scheduleL: F1065ScheduleL | null;
  /** One entry for each K-1 in the file. */
  k1s: F1065K1[];
  /** In plain words, what the owner still has to type or add. Empty when everything was found. */
  toAsk: string[];
}

/** True when any page of the file belongs to a Form 1065 or its K-1. */
export function isF1065File(pages: readonly PageContent[]): boolean {
  return pages.some((p) => isF1065Page1(p) || isF1065K1(p));
}

export function readF1065Return(pages: readonly PageContent[]): F1065Return {
  const firstAt = pages.findIndex(isF1065Page1);
  const first = pages[firstAt];
  // The balance sheet follows page 1 of its return. One printed before it belongs to something else, such as a
  // state return saved in the same file.
  const balance = pages.find((page, at) => at > firstAt && isF1065ScheduleL(page));
  const page1 = first ? readF1065Page1(first) : null;
  const scheduleL = balance ? readF1065ScheduleL(balance) : null;
  const k1s = pages.filter(isF1065K1).map(readF1065K1);

  const toAsk: string[] = [];
  // A file of K-1s alone is complete as it is. The return is only asked for when the file has no K-1 either.
  if (!page1 && k1s.length === 0) toAsk.push("page 1 of Form 1065");
  if (page1) {
    toAsk.push(...linesToAsk(page1));
    if (!scheduleL) toAsk.push("the balance sheet (Schedule L)");
    else {
      for (const row of scheduleL.missing) toAsk.push(`balance sheet: ${row}`);
      // Liability lines are often left empty for a good reason. Total assets never is.
      if (scheduleL.rows.totalAssets?.endOfYear === null) toAsk.push("balance sheet: totalAssets");
    }
  }
  for (const k1 of k1s) for (const item of k1.missing) toAsk.push(`K-1: ${item}`);

  return { page1, scheduleL, k1s, toAsk };
}

/**
 * Cash a partnership had available to pay debt in the year: ordinary business income (line 23), plus depreciation
 * (line 16c), plus interest (line 15). Guaranteed payments are not added back here. They are the partners' pay,
 * and are counted as the owners' wages, the same way officer compensation is for a corporation.
 * Null when any of the three lines is not known.
 */
export function cashAvailableFromPartnership(page1: F1065Page1): number | null {
  const amount = (name: "ordinaryBusinessIncome" | "depreciation" | "interest") => page1.lines[name]?.amount ?? null;
  return cashAvailableFromReturn({
    businessIncome: amount("ordinaryBusinessIncome"),
    depreciation: amount("depreciation"),
    interest: amount("interest"),
  });
}
