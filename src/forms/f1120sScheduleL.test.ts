import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import type { PageContent } from "../readers/page";
import { readPage } from "../readers/pdfjs";
import { isF1120SScheduleL, readF1120SScheduleL } from "./f1120sScheduleL";

async function pages(path: string): Promise<PageContent[]> {
  const pdf = await getDocument({ data: new Uint8Array(readFileSync(path)), useSystemFonts: true }).promise;
  const all: PageContent[] = [];
  for (let n = 1; n <= pdf.numPages; n += 1) all.push(await readPage(await pdf.getPage(n)));
  return all;
}

describe("Form 1120-S, Schedule L, saved with form fields", () => {
  it("finds the balance sheet page by its printed words", async () => {
    const all = await pages("tests/fixtures/returns/harbor-street-bakery-1120s-2025-form-fields.pdf");
    expect(all.filter(isF1120SScheduleL).map((p) => p.pageNumber)).toEqual([4]);
  });

  it("matches the made-up sample's truth file, and the approved design", async () => {
    const all = await pages("tests/fixtures/returns/harbor-street-bakery-1120s-2025-form-fields.pdf");
    const found = readF1120SScheduleL(all.find(isF1120SScheduleL)!);
    const truth = JSON.parse(
      readFileSync("tests/fixtures/returns/harbor-street-bakery-1120s-2025.truth.json", "utf8"),
    ) as { scheduleL: Record<string, { beginningOfYear: number; endOfYear: number }>; totalLiabilities: object };

    expect(found.missing).toEqual([]);
    expect(found.rows.totalAssets).toEqual(truth.scheduleL["15"]);
    expect(found.rows.accountsPayable).toEqual(truth.scheduleL["16"]);
    expect(found.rows.debtDueWithinOneYear).toEqual(truth.scheduleL["17"]);
    expect(found.rows.otherCurrentLiabilities).toEqual(truth.scheduleL["18"]);
    expect(found.rows.debtDueAfterOneYear).toEqual(truth.scheduleL["20"]);
    // Left empty in the sample: empty, not zero.
    expect(found.rows.loansFromShareholders).toEqual({ beginningOfYear: null, endOfYear: null });
    expect(found.totalLiabilities).toEqual(truth.totalLiabilities);

    // The approved design: total assets 612,400 and total liabilities 298,700, so equity 313,700 and 0.95 debt to worth.
    const assets = found.rows.totalAssets!.endOfYear!;
    const liabilities = found.totalLiabilities.endOfYear!;
    expect(assets - liabilities).toBe(313_700);
    expect(Math.round((liabilities / (assets - liabilities)) * 100) / 100).toBe(0.95);
  });

  it("reads a blank balance sheet as empty, with no total", async () => {
    const all = await pages("tests/fixtures/irs-blank/2025/f1120s.pdf");
    const found = readF1120SScheduleL(all.find(isF1120SScheduleL)!);
    expect(found.missing).toEqual([]);
    expect(found.totalLiabilities).toEqual({ beginningOfYear: null, endOfYear: null });
  });
});
