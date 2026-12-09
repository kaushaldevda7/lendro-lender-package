/**
 * What the Upload step says about each file, in plain words. Pure, so it is tested without a browser.
 */

import type { ReadFile } from "../forms/readFile";

export interface FileRow {
  /** True when the file was read. False rows are shown as a warning with a way forward. */
  ok: boolean;
  title: string;
  detail: string;
  /** For the anonymous counter: the form and year, when known. Never the file's name or any number from it. */
  signal: { form: "1040" | "1120" | "1120-S" | "1065" | "other"; year: number | null };
  /** True for the second and later returns found in one file, so the file is counted once. */
  sameFile?: true;
}

/** Where in its file a return sits, when the file holds more than one. */
export interface PageRange {
  firstPage: number;
  lastPage: number;
  /** True for every return after the first one in the file. */
  later: boolean;
}

/** What the page hands over for one dropped file: either what was read, or that the file could not be opened. */
export type Dropped = ReadFile | { kind: "unopenable"; password?: true };

function taxYearOf(read: ReadFile): number | null {
  switch (read.kind) {
    case "1120-S":
      return read.result.page1?.taxYear ?? read.result.k1s[0]?.taxYear ?? null;
    case "1120":
      return read.result.page1?.taxYear ?? null;
    case "1065":
      return read.result.page1?.taxYear ?? read.result.k1s[0]?.taxYear ?? null;
    case "1040":
      return (
        read.result.form1040?.taxYear ?? read.result.scheduleCs[0]?.taxYear ?? read.result.scheduleE?.taxYear ?? null
      );
    default:
      return null;
  }
}

/** Which part of a return the file holds, when it is not the whole thing. */
function partOf(read: ReadFile): string {
  if (read.kind === "1120-S" && !read.result.page1) return "Schedule K-1 (Form 1120-S)";
  if (read.kind === "1065" && !read.result.page1) return "Schedule K-1 (Form 1065)";
  if (read.kind === "1040" && !read.result.form1040) {
    if (read.result.scheduleCs.length > 0) return "Schedule C (Form 1040)";
    return "Schedule E (Form 1040)";
  }
  return `Form ${read.kind}`;
}

export function describeFile(fileName: string, pageCount: number, dropped: Dropped, range?: PageRange): FileRow {
  const row = describeWhole(fileName, pageCount, dropped);
  if (!range) return row;
  const pages = range.firstPage === range.lastPage ? `page ${range.firstPage}` : `pages ${range.firstPage} to ${range.lastPage}`;
  return { ...row, detail: `${fileName} · ${pages}`, ...(range.later ? { sameFile: true as const } : {}) };
}

function describeWhole(fileName: string, pageCount: number, dropped: Dropped): FileRow {
  const pages = pageCount === 1 ? "1 page" : `${pageCount} pages`;
  switch (dropped.kind) {
    case "1120-S":
    case "1120":
    case "1065":
    case "1040": {
      const year = taxYearOf(dropped);
      const title = year === null ? partOf(dropped) : `${partOf(dropped)}, tax year ${year}`;
      return { ok: true, title, detail: `${fileName} · ${pages}`, signal: { form: dropped.kind, year } };
    }
    case "4562": {
      const year = dropped.f4562[0]?.taxYear ?? null;
      return {
        ok: true,
        title: year === null ? "Form 4562" : `Form 4562, tax year ${year}`,
        detail: `${fileName} · ${pages}`,
        signal: { form: "other", year },
      };
    }
    case "scan":
      return {
        ok: false,
        title: "This file can't be read",
        detail: `${fileName} looks like a scan or a photo. You can type its numbers yourself, below.`,
        signal: { form: "other", year: null },
      };
    case "unopenable":
      if (dropped.password) {
        return {
          ok: false,
          title: "This file has a password",
          detail: `${fileName} is locked. Open it with its password, print it to a new PDF, and add that copy.`,
          signal: { form: "other", year: null },
        };
      }
      return {
        ok: false,
        title: "This file can't be opened",
        detail: `${fileName} is not a PDF, or it is damaged.`,
        signal: { form: "other", year: null },
      };
    case "other":
      if (dropped.state) {
        return {
          ok: false,
          title: "This looks like a state return",
          detail: `${fileName} is not a federal return. Add Form 1040, 1120-S, 1065 or 1120.`,
          signal: { form: "other", year: null },
        };
      }
      return {
        ok: false,
        title: "This isn't a return Lendro reads",
        detail: `${fileName} is not Form 1040, 1120-S, 1065 or 1120.`,
        signal: { form: "other", year: null },
      };
  }
}

/** The line under the list, such as "3 files read on this computer. Nothing was uploaded." */
export function summaryLine(rows: readonly FileRow[]): string {
  const read = rows.filter((r) => r.ok && !r.sameFile).length;
  if (read === 0) return "Nothing was uploaded.";
  const files = read === 1 ? "1 file" : `${read} files`;
  return `${files} read on this computer. Nothing was uploaded.`;
}

/**
 * The same summary for a screen reader, said once the files have been read. It also names each file that needs a
 * look, because the yellow rows are only seen, not heard.
 */
export function spokenSummary(rows: readonly FileRow[]): string {
  const problems = rows.filter((r) => !r.ok).map((r) => r.title);
  if (problems.length === 0) return summaryLine(rows);
  const count = problems.length === 1 ? "1 file needs a look" : `${problems.length} files need a look`;
  return `${summaryLine(rows)} ${count}: ${problems.join("; ")}.`;
}
