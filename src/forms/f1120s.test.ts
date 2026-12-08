import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { readAmount, type PageContent } from "../readers/page";
import { readPage } from "../readers/pdfjs";
import { isF1120SPage1, readF1120SPage1 } from "./f1120s";

const returns = "tests/fixtures/returns/";

async function firstPage(path: string): Promise<PageContent> {
  const data = new Uint8Array(readFileSync(path));
  const pdf = await getDocument({ data, useSystemFonts: true }).promise;
  return readPage(await pdf.getPage(1));
}

describe("Form 1120-S, page 1, saved with form fields", () => {
  it("finds every line in the made-up sample return and matches its truth file", async () => {
    const page = await firstPage(`${returns}harbor-street-bakery-1120s-2025-form-fields.pdf`);
    const truth = JSON.parse(readFileSync(`${returns}harbor-street-bakery-1120s-2025.truth.json`, "utf8")) as {
      taxYear: number;
      lines: Record<string, number | string>;
    };

    expect(isF1120SPage1(page)).toBe(true);
    const found = readF1120SPage1(page);

    expect(found.missing).toEqual([]);
    expect(found.taxYear).toBe(truth.taxYear);
    expect(found.lines.grossReceipts?.amount).toBe(truth.lines["1a"]);
    expect(found.lines.officerCompensation?.amount).toBe(truth.lines["7"]);
    expect(found.lines.interest?.amount).toBe(truth.lines["13"]);
    expect(found.lines.depreciation?.amount).toBe(truth.lines["14"]);
    expect(found.lines.ordinaryBusinessIncome?.amount).toBe(truth.lines["22"]);

    // The cash available in the approved design: 184,200 + 41,500 + 22,800 = 248,500.
    const cash =
      found.lines.ordinaryBusinessIncome!.amount! + found.lines.depreciation!.amount! + found.lines.interest!.amount!;
    expect(cash).toBe(248_500);
  });

  it("says where each number came from", async () => {
    const page = await firstPage(`${returns}harbor-street-bakery-1120s-2025-form-fields.pdf`);
    const source = readF1120SPage1(page).lines.depreciation!.source;
    expect(source.form).toBe("1120-S");
    expect(source.pageNumber).toBe(1);
    expect(source.printedLine).toBe("14");
    expect(source.rowText).toContain("Depreciation");
  });

  it("reads a blank form as empty lines, not as zeros", async () => {
    const page = await firstPage("tests/fixtures/irs-blank/2025/f1120s.pdf");
    const found = readF1120SPage1(page);
    expect(found.missing).toEqual([]);
    expect(found.lines.grossReceipts?.amount).toBeNull();
    expect(found.lines.ordinaryBusinessIncome?.amount).toBeNull();
  });

  it("does not take another form for a 1120-S", async () => {
    const page = await firstPage("tests/fixtures/irs-blank/2025/f1065.pdf");
    expect(isF1120SPage1(page)).toBe(false);
  });
});

describe("reading an amount", () => {
  it("handles commas, brackets, minus signs and empty fields", () => {
    expect(readAmount("1,412,600")).toBe(1_412_600);
    expect(readAmount("(38,900)")).toBe(-38_900);
    expect(readAmount("-500")).toBe(-500);
    expect(readAmount("0")).toBe(0);
    expect(readAmount("  ")).toBeNull();
    expect(readAmount("$ 22,800.")).toBe(22800);
    expect(readAmount("22,8oo")).toBeUndefined();
    expect(readAmount("see statement")).toBeUndefined();
  });
});
