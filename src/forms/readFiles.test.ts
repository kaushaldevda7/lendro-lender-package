/**
 * People often save several returns as one PDF: three years together, or the business and the personal return.
 * Every return in the file must be read, each exactly as it reads from a file of its own.
 */

import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { PageContent } from "../readers/page";
import { pagesOf } from "../testing/pdf";
import { readFile, readFiles, type ReadFile } from "./readFile";

const FOLDER = "tests/fixtures/returns";
const open = (name: string) => pagesOf(`${FOLDER}/${name}-printed-text.pdf`);

/** Pages put one after another, numbered as they would be in one PDF. */
const together = (...files: PageContent[][]): PageContent[] => files.flat().map((page, index) => ({ ...page, pageNumber: index + 1 }));
const withoutPlaces = (read: ReadFile | ReadFile[]): unknown => JSON.parse(JSON.stringify(read, (key, value) => (key === "pageNumber" ? undefined : value)));

describe("several returns saved as one PDF", () => {
  it("reads every sample file exactly as before", async () => {
    for (const name of readdirSync(FOLDER).filter((n) => n.endsWith(".pdf"))) {
      const pages = await pagesOf(`${FOLDER}/${name}`);
      expect(readFiles(pages), name).toEqual([{ read: readFile(pages), firstPage: 1, lastPage: pages.length }]);
    }
  }, 120000);

  it("reads three years of the business return from one file", async () => {
    const years = [await open("harbor-street-bakery-1120s-2023"), await open("harbor-street-bakery-1120s-2024"), await open("harbor-street-bakery-1120s-2025")];
    const parts = readFiles(together(...years));
    expect(withoutPlaces(parts.map((p) => p.read))).toEqual(withoutPlaces(years.map((pages) => readFile(pages))));
    expect(parts.map((p) => [p.firstPage, p.lastPage])).toEqual([[1, 5], [6, 10], [11, 15]]);
  });

  it("keeps the K-1 with the business return and reads the personal return after it", async () => {
    const business = await open("harbor-street-bakery-1120s-2025");
    const k1 = await open("harbor-street-bakery-1120s-k1-2025");
    const owner = await open("harbor-street-owner-1040-2025");
    for (const pages of [together(business, k1, owner), together(owner, business, k1)]) {
      const reads = readFiles(pages).map((p) => p.read);
      expect(reads.map((r) => r.kind).sort()).toEqual(["1040", "1120-S"]);
      const s = reads.find((r) => r.kind === "1120-S")!;
      const o = reads.find((r) => r.kind === "1040")!;
      expect(withoutPlaces(s)).toEqual(withoutPlaces(readFile(together(business, k1))));
      expect(withoutPlaces(o)).toEqual(withoutPlaces(readFile(owner)));
    }
  });

  it("reads two years of the personal return, each with all its lines", async () => {
    const y24 = await open("harbor-street-owner-1040-2024");
    const y25 = await open("harbor-street-owner-1040-2025");
    const reads = readFiles(together(y24, y25)).map((p) => p.read);
    expect(withoutPlaces(reads)).toEqual(withoutPlaces([readFile(y24), readFile(y25)]));
  });

  it("keeps the schedules with the personal return they follow", async () => {
    const owner = await open("sample-owner-1040-2025");
    const c = await open("sample-owner-schedule-c-2025");
    const business = await open("harbor-street-bakery-1065-2025");
    const reads = readFiles(together(owner, c, business)).map((p) => p.read);
    expect(withoutPlaces(reads)).toEqual(withoutPlaces([readFile(together(owner, c)), readFile(business)]));
  });

  it("leaves out a second copy of the same return", async () => {
    const business = await open("harbor-street-bakery-1120s-2025");
    const parts = readFiles(together(business, business));
    expect(parts).toHaveLength(1);
    expect(parts[0]).toMatchObject({ firstPage: 1, lastPage: 5 });
  });

  it("does not split a blank form or a file with no return", async () => {
    const blank = await pagesOf("tests/fixtures/irs-blank/2025/f1120s.pdf");
    expect(readFiles(together(blank, blank))).toHaveLength(1);
    expect(readFiles([])).toEqual([{ read: { kind: "scan" }, firstPage: 1, lastPage: 0 }]);
  });
});
