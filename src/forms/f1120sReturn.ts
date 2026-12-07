/**
 * Form 1120-S, the whole file: takes every page of what the owner dropped in and returns the numbers the check
 * needs, with a list of what could not be found. A file may hold the return, its K-1s, or both.
 */

import type { PageContent } from "../readers/page";
import { isF1120SPage1, readF1120SPage1, type F1120SPage1 } from "./f1120s";
import { isF1120SK1, readF1120SK1, type F1120SK1 } from "./f1120sK1";
import { isF1120SScheduleL, readF1120SScheduleL, type F1120SScheduleL } from "./f1120sScheduleL";

export interface F1120SReturn {
  /** Page 1 of the return. Null when the file does not hold it. */
  page1: F1120SPage1 | null;
  /** The balance sheet. Null when the file does not hold it. */
  scheduleL: F1120SScheduleL | null;
  /** One entry for each K-1 in the file. */
  k1s: F1120SK1[];
  /** In plain words, what the owner still has to type or add. Empty when everything was found. */
  toAsk: string[];
}

/** True when any page of the file belongs to a Form 1120-S or its K-1. */
export function isF1120SFile(pages: readonly PageContent[]): boolean {
  return pages.some((p) => isF1120SPage1(p) || isF1120SK1(p));
}

export function readF1120SReturn(pages: readonly PageContent[]): F1120SReturn {
  const first = pages.find(isF1120SPage1);
  const balance = pages.find(isF1120SScheduleL);
  const page1 = first ? readF1120SPage1(first) : null;
  const scheduleL = balance ? readF1120SScheduleL(balance) : null;
  const k1s = pages.filter(isF1120SK1).map(readF1120SK1);

  const toAsk: string[] = [];
  if (!page1) toAsk.push("page 1 of Form 1120-S");
  else {
    for (const line of page1.missing) toAsk.push(`page 1: ${line}`);
    for (const [name, found] of Object.entries(page1.lines)) if (found.amount === null) toAsk.push(`page 1: ${name}`);
  }
  if (!scheduleL) toAsk.push("the balance sheet (Schedule L)");
  else {
    for (const row of scheduleL.missing) toAsk.push(`balance sheet: ${row}`);
    // Liability lines are often left empty for a good reason. Total assets never is.
    if (scheduleL.rows.totalAssets?.endOfYear === null) toAsk.push("balance sheet: totalAssets");
  }
  for (const k1 of k1s) for (const item of k1.missing) toAsk.push(`K-1: ${item}`);

  return { page1, scheduleL, k1s, toAsk };
}
