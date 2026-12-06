import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import type { PageContent } from "../readers/page";
import { readPage } from "../readers/pdfjs";
import { isF1120SPage1 } from "./f1120s";
import { isF1120SK1, readF1120SK1 } from "./f1120sK1";

async function firstPage(path: string): Promise<PageContent> {
  const pdf = await getDocument({ data: new Uint8Array(readFileSync(path)), useSystemFonts: true }).promise;
  return readPage(await pdf.getPage(1));
}

const SAMPLE = "tests/fixtures/returns/harbor-street-bakery-1120s-k1-2025-form-fields.pdf";

describe("Schedule K-1 (Form 1120-S), saved with form fields", () => {
  it("matches the made-up sample's truth file", async () => {
    const page = await firstPage(SAMPLE);
    const truth = JSON.parse(
      readFileSync("tests/fixtures/returns/harbor-street-bakery-1120s-k1-2025.truth.json", "utf8"),
    ) as { taxYear: number; allocationPercent: number; ordinaryBusinessIncome: number; distributions: number };

    expect(isF1120SK1(page)).toBe(true);
    expect(readF1120SK1(page)).toEqual({
      taxYear: truth.taxYear,
      allocationPercent: truth.allocationPercent,
      ordinaryBusinessIncome: truth.ordinaryBusinessIncome,
      distributions: truth.distributions,
      missing: [],
    });
  });

  it("with one owner, box 1 equals line 22 of the return", async () => {
    const k1 = readF1120SK1(await firstPage(SAMPLE));
    const ret = JSON.parse(
      readFileSync("tests/fixtures/returns/harbor-street-bakery-1120s-2025.truth.json", "utf8"),
    ) as { lines: Record<string, number> };
    expect(k1.allocationPercent).toBe(100);
    expect(k1.ordinaryBusinessIncome).toBe(ret.lines["22"]);
  });

  it.each(["2025", "2026"])("reads a blank %s K-1 as empty, not zero", async (year) => {
    const page = await firstPage(`tests/fixtures/irs-blank/${year}/f1120ssk.pdf`);
    expect(isF1120SK1(page)).toBe(true);
    expect(readF1120SK1(page)).toEqual({
      taxYear: Number(year),
      allocationPercent: null,
      ordinaryBusinessIncome: null,
      distributions: null,
      missing: [],
    });
  });

  it("is not taken for the return, a partnership K-1 or another form", async () => {
    expect(isF1120SPage1(await firstPage(SAMPLE))).toBe(false);
    expect(isF1120SK1(await firstPage("tests/fixtures/irs-blank/2025/f1120s.pdf"))).toBe(false);
    expect(isF1120SK1(await firstPage("tests/fixtures/irs-blank/2025/f1065sk1.pdf"))).toBe(false);
    expect(isF1120SK1(await firstPage("tests/fixtures/irs-blank/2025/f1040.pdf"))).toBe(false);
  });
});
