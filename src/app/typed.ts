/**
 * A return with no file behind it: the owner has only a paper copy or a scan, and types the numbers.
 *
 * It is the same shape as a return read from a PDF with nothing found on it, so the Review step asks for every
 * number, line by line, and everything after that works as it does for a file.
 */

import type { ReadFile } from "../forms/readFile";
import type { FileRow } from "./describe";

export type TypedKind = "1120-S" | "1065" | "1120" | "Schedule C";

/** The choices on the Upload step, in the words an owner knows. */
export const TYPED_KINDS: ReadonlyArray<{ kind: TypedKind; label: string }> = [
  { kind: "1120-S", label: "S corporation (Form 1120-S)" },
  { kind: "1065", label: "Partnership (Form 1065)" },
  { kind: "1120", label: "C corporation (Form 1120)" },
  { kind: "Schedule C", label: "Sole proprietor (Schedule C)" },
];

/** The last three tax years a return can exist for: the three calendar years before this one, newest first. */
export function yearsToOffer(today: Date): number[] {
  const year = today.getFullYear();
  return [year - 1, year - 2, year - 3];
}

export function typedReturn(kind: TypedKind, taxYear: number): ReadFile {
  const page1 = { taxYear, lines: {}, missing: [] };
  switch (kind) {
    case "1120-S":
      return { kind: "1120-S", result: { page1, scheduleL: null, k1s: [], toAsk: [] } };
    case "1065":
      return { kind: "1065", result: { page1, scheduleL: null, k1s: [], toAsk: [] } };
    case "1120":
      return { kind: "1120", result: { page1, scheduleL: null, toAsk: [] } };
    case "Schedule C":
      return { kind: "1040", result: { form1040: null, scheduleCs: [page1], scheduleE: null, toAsk: [] } };
  }
}

/** How the typed return shows in the list of files. */
export function typedRow(kind: TypedKind, taxYear: number): FileRow {
  return {
    ok: true,
    title: `${kind === "Schedule C" ? "Schedule C (Form 1040)" : `Form ${kind}`}, tax year ${taxYear}`,
    detail: "No file. You type the numbers on the next step.",
    signal: { form: kind === "Schedule C" ? "1040" : kind, year: taxYear },
    // Not a file, so the count of files read leaves it out.
    sameFile: true,
  };
}
