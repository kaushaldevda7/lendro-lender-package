import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { pagesOf } from "../testing/pdf";
import { readFile } from "./readFile";

/**
 * Every blank form on file, for every tax year on file, must be recognised and read as empty with nothing
 * "missing". Missing would mean the rules cannot find a line on that year's layout.
 */
const blank = "tests/fixtures/irs-blank/";
const years = ["2023", "2024", "2025", "2026"];

async function read(year: string, ...forms: string[]) {
  const pages = [];
  for (const form of forms) pages.push(...(await pagesOf(`${blank}${year}/${form}.pdf`)));
  return readFile(pages);
}
const has = (year: string, ...forms: string[]) => forms.every((f) => existsSync(`${blank}${year}/${f}.pdf`));

describe.each(years)("blank forms for tax year %s", (year) => {
  it.runIf(has(year, "f1120s"))("Form 1120-S", async () => {
    const file = await read(year, "f1120s");
    if (file.kind !== "1120-S") throw new Error(`read as ${file.kind}`);
    expect(file.result.page1!.taxYear).toBe(Number(year));
    expect(file.result.page1!.missing).toEqual([]);
    expect(Object.values(file.result.page1!.lines).map((l) => l.amount)).toEqual([null, null, null, null, null]);
    expect(file.result.scheduleL!.missing).toEqual([]);
  });

  it.runIf(has(year, "f1120ssk"))("Schedule K-1 (Form 1120-S)", async () => {
    const file = await read(year, "f1120ssk");
    if (file.kind !== "1120-S") throw new Error(`read as ${file.kind}`);
    expect(file.result.k1s).toEqual([
      { taxYear: Number(year), allocationPercent: null, ordinaryBusinessIncome: null, distributions: null, missing: [] },
    ]);
  });

  it.runIf(has(year, "f1120"))("Form 1120", async () => {
    const file = await read(year, "f1120");
    if (file.kind !== "1120") throw new Error(`read as ${file.kind}`);
    expect(file.result.page1!.taxYear).toBe(Number(year));
    expect(file.result.page1!.missing).toEqual([]);
    expect(Object.values(file.result.page1!.lines).map((l) => l.amount)).toEqual([null, null, null, null, null, null]);
    expect(file.result.scheduleL!.missing).toEqual([]);
  });

  it.runIf(has(year, "f1040", "f1040sc", "f1040se"))("Form 1040 with Schedules C and E", async () => {
    const file = await read(year, "f1040", "f1040sc", "f1040se");
    if (file.kind !== "1040") throw new Error(`read as ${file.kind}`);
    expect(file.result.form1040!.taxYear).toBe(Number(year));
    expect(file.result.form1040!.missing).toEqual([]);
    expect(file.result.scheduleCs).toHaveLength(1);
    expect(file.result.scheduleCs[0]!.taxYear).toBe(Number(year));
    expect(file.result.scheduleCs[0]!.missing).toEqual([]);
    expect(file.result.scheduleE!.taxYear).toBe(Number(year));
    expect(file.result.scheduleE!.missing).toEqual([]);
  });
});
