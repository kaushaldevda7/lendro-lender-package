/**
 * The front door for a dropped file: works out which return it is and reads it with the right rules.
 * A scan, which has no text to read, is named as such so its numbers can be typed in.
 */

import type { PageContent } from "../readers/page";
import { isF1065File, readF1065Return, type F1065Return } from "./f1065Return";
import { isF1040File, readF1040Return, type F1040Return } from "./f1040";
import { isF1120File, readF1120Return, type F1120Return } from "./f1120";
import { isF1120SFile, readF1120SReturn, type F1120SReturn } from "./f1120sReturn";

export type ReadFile =
  | { kind: "1120-S"; result: F1120SReturn }
  | { kind: "1120"; result: F1120Return }
  | { kind: "1040"; result: F1040Return }
  | { kind: "1065"; result: F1065Return }
  /** A scan or photo: there is no text in the file to read. */
  | { kind: "scan" }
  /** Text can be read, but it is not one of the supported returns. */
  | { kind: "other" };

/** A page of a real return carries hundreds of printed characters. A scan carries none, or a stray few. */
function isScan(pages: readonly PageContent[]): boolean {
  const characters = pages.reduce((sum, p) => sum + p.texts.reduce((n, t) => n + t.text.trim().length, 0), 0);
  return pages.length === 0 || characters < 40 * pages.length;
}

export function readFile(pages: readonly PageContent[]): ReadFile {
  if (isScan(pages)) return { kind: "scan" };
  if (isF1120SFile(pages)) return { kind: "1120-S", result: readF1120SReturn(pages) };
  if (isF1120File(pages)) return { kind: "1120", result: readF1120Return(pages) };
  if (isF1065File(pages)) return { kind: "1065", result: readF1065Return(pages) };
  if (isF1040File(pages)) return { kind: "1040", result: readF1040Return(pages) };
  return { kind: "other" };
}
