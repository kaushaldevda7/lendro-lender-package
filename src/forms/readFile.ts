/**
 * The front door for a dropped file: works out which return it is and reads it with the right rules.
 * A scan, which has no text to read, is named as such so its numbers can be typed in.
 */

import type { PageContent } from "../readers/page";
import { isF1065Page1, readF1065Page1 } from "./f1065";
import { isF1065File, readF1065Return, type F1065Return } from "./f1065Return";
import { isF1040File, isF1040Page1, readF1040, readF1040Return, type F1040Return } from "./f1040";
import { isF1120File, isF1120Page1, readF1120Page1, readF1120Return, type F1120Return } from "./f1120";
import { isF1120SPage1, readF1120SPage1 } from "./f1120s";
import { isF1120SFile, readF1120SReturn, type F1120SReturn } from "./f1120sReturn";
import { readF4562s, type F4562 } from "./f4562";

/** Every Form 4562 found in the file, kept for the depreciation cross-check. Absent in checks saved before it existed. */
interface WithDepreciationForms {
  f4562?: F4562[];
}

export type ReadFile =
  | ({ kind: "1120-S"; result: F1120SReturn } & WithDepreciationForms)
  | ({ kind: "1120"; result: F1120Return } & WithDepreciationForms)
  | ({ kind: "1040"; result: F1040Return } & WithDepreciationForms)
  | ({ kind: "1065"; result: F1065Return } & WithDepreciationForms)
  /** Form 4562 on its own, without the return it belongs to. */
  | { kind: "4562"; f4562: F4562[] }
  /** A scan or photo: there is no text in the file to read. */
  | { kind: "scan" }
  /** Text can be read, but it is not one of the supported returns. "state" is set when it looks like a state return. */
  | { kind: "other"; state?: true };

/** A page of a real return carries hundreds of printed characters. A scan carries none, or a stray few. */
function isScan(pages: readonly PageContent[]): boolean {
  const characters = pages.reduce((sum, p) => sum + p.texts.reduce((n, t) => n + t.text.trim().length, 0), 0);
  return pages.length === 0 || characters < 40 * pages.length;
}

/**
 * True for a page of a state return. A state form names the federal form it takes its amounts from ("federal
 * Form 1120-S, line 22"), and a federal form never calls itself federal. A state return repeats the federal line
 * names with its own amounts, so nothing is read from such a page.
 */
export function isStatePage(page: PageContent): boolean {
  return /\bfederal\s+(forms?|schedules?|returns?)\b/i.test(page.texts.map((t) => t.text).join(" "));
}

export function readFile(all: readonly PageContent[]): ReadFile {
  if (isScan(all)) return { kind: "scan" };
  const pages = all.filter((page) => !isStatePage(page));
  const f4562 = readF4562s(pages);
  if (isF1120SFile(pages)) return { kind: "1120-S", result: readF1120SReturn(pages), f4562 };
  if (isF1120File(pages)) return { kind: "1120", result: readF1120Return(pages), f4562 };
  if (isF1065File(pages)) return { kind: "1065", result: readF1065Return(pages), f4562 };
  if (isF1040File(pages)) return { kind: "1040", result: readF1040Return(pages), f4562 };
  if (f4562.length > 0) return { kind: "4562", f4562 };
  return pages.length < all.length ? { kind: "other", state: true } : { kind: "other" };
}

/**
 * True for the first page of a return that has amounts on it. A cover sheet or a signature form that only names
 * the return does not count, and neither does a blank form.
 */
function startsAReturn(page: PageContent): boolean {
  const anyLine = (lines: object) => Object.keys(lines).length > 0;
  if (isStatePage(page)) return false;
  if (isF1120SPage1(page)) return anyLine(readF1120SPage1(page).lines);
  if (isF1120Page1(page)) return anyLine(readF1120Page1(page).lines);
  if (isF1065Page1(page)) return anyLine(readF1065Page1(page).lines);
  if (isF1040Page1(page)) return anyLine(readF1040([page]).lines);
  return false;
}

/** One return found in a file, with the pages of the file it sits on. */
export interface ReadPart {
  read: ReadFile;
  firstPage: number;
  lastPage: number;
}

/** The same thing read twice, for example a filing copy and a client copy, wherever each sits in the file. */
function sameRead(a: ReadFile, b: ReadFile): boolean {
  const withoutPlaces = (read: ReadFile) => JSON.stringify(read, (key, value: unknown) => (key === "pageNumber" ? undefined : value));
  return withoutPlaces(a) === withoutPlaces(b);
}

/**
 * Reads every return in a file. People often save several years, or the business and the personal return, as one
 * PDF. Each return runs from its own first page to the page before the next return's first page, so the schedules
 * and K-1s that follow a return stay with it. A second copy of a return already read is left out.
 *
 * A file with one return, or none, gives exactly what readFile gives.
 */
export function readFiles(pages: readonly PageContent[]): ReadPart[] {
  const whole = (): ReadPart[] => [{ read: readFile(pages), firstPage: 1, lastPage: pages.length }];
  if (isScan(pages)) return whole();
  const starts = pages.flatMap((page, index) => (startsAReturn(page) ? [index] : []));
  if (starts.length < 2) return whole();

  const parts: ReadPart[] = [];
  starts.forEach((start, n) => {
    // Pages before the first return, such as a cover letter, stay with the first return.
    const from = n === 0 ? 0 : start;
    const to = n + 1 < starts.length ? starts[n + 1]! : pages.length;
    const read = readFile(pages.slice(from, to));
    if (read.kind === "scan" || read.kind === "other") return;
    if (parts.some((earlier) => sameRead(earlier.read, read))) return;
    parts.push({ read, firstPage: from + 1, lastPage: to });
  });
  return parts.length === 0 ? whole() : parts;
}
