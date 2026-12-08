import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { checkInputs, SAMPLE_FORM } from "../app/loanForm";
import { buildReview, valueOf, withChange, yearFigures, type Changes } from "../app/review";
import { typedReturn } from "../app/typed";
import { runCheck } from "../engine/check";
import { readFile, type ReadFile } from "../forms/readFile";
import { pagesOf } from "../testing/pdf";
import { buildPackage, shown } from "./model";
import { packagePdf } from "./pdf";
import { packageXlsx } from "./xlsx";

const returns = "tests/fixtures/returns/";

async function samplePackage(changes: Changes = {}, form = SAMPLE_FORM) {
  const files: ReadFile[] = [];
  for (const year of [2023, 2024, 2025]) {
    files.push(readFile(await pagesOf(`${returns}harbor-street-bakery-1120s-${year}-form-fields.pdf`)));
    files.push(readFile(await pagesOf(`${returns}harbor-street-owner-1040-${year}-form-fields.pdf`)));
  }
  const review = buildReview(files);
  const inputs = checkInputs(form, yearFigures(review, changes)!)!;
  return buildPackage({ review, changes, form, inputs, result: runCheck(inputs), today: new Date(2026, 11, 7) });
}

const row = (model: Awaited<ReturnType<typeof samplePackage>>, label: string) =>
  model.sections.flatMap((s) => s.rows).find((r) => r.label === label)!;
const cells = (r: { amounts: Array<number | null>; as: "money" | "minus" | "times" }) => r.amounts.map((a) => shown(a, r.as));

describe("the package for the sample company", () => {
  it("has the approved design's summary", async () => {
    const m = await samplePackage();
    expect(m.businessName).toBe("Harbor Street Bakery LLC");
    expect(m.prepared).toBe("December 2026");
    expect(m.years).toEqual([2023, 2024, 2025]);
    expect(Math.round(m.request.monthlyPayment)).toBe(12_940);
    expect(shown(m.headline.businessCoverage, "times")).toBe("1.60x");
    expect(shown(m.headline.globalCoverage, "times")).toBe("1.40x");
    expect(m.headline.cashAvailable).toBe(248_500);
    expect(m.glance.map((r) => [r.label, ...cells(r)])).toEqual([
      ["Gross receipts", "1,455,000", "1,502,800", "1,412,600"],
      ["Cash available for debt payments", "255,000", "270,400", "248,500"],
      ["New loan payments", "155,277", "155,277", "155,277"],
      ["Debt service coverage", "1.64x", "1.74x", "1.60x"],
      ["Global coverage", "1.44x", "1.51x", "1.40x"],
      ["Debt to worth", "1.47x", "1.16x", "0.95x"],
    ]);
    expect(m.loans.map((l) => [l.name, Math.round(l.monthlyPayment), l.after])).toEqual([
      ["New loan, this request", 12_940, "New"],
      ["Home mortgage", 2_400, "Continues"],
      ["Car loan", 800, "Continues"],
      ["Equipment loan", 2_150, "Paid off by the new loan"],
    ]);
    expect(m.points.slice(0, 2)).toEqual(["Sales fell 6% from 2024 to 2025. Be ready to explain why.", "Cash flow was lower in 2025 than in 2024."]);
    expect(m.changedByBorrower).toEqual([]);
  });

  it("has the approved design's spread, with a source for every line", async () => {
    const m = await samplePackage();
    expect(m.sections.map((s) => s.title)).toEqual(["Income", "Cash flow", "Balance sheet", "Business and owner together"]);
    expect(row(m, "Depreciation").source).toBe("Line 14");
    expect(row(m, "Gross receipts").source).toBe("Line 1a");
    expect(cells(row(m, "Equity"))).toEqual(["231,500", "276,600", "313,700"]);
    expect(cells(row(m, "Debt to worth"))).toEqual(["1.47x", "1.16x", "0.95x"]);
    expect(cells(row(m, "Personal income tax"))).toEqual(["(37,000)", "(38,900)", "(36,500)"]);
    expect(cells(row(m, "Living costs*"))).toEqual(["(36,000)", "(36,000)", "(36,000)"]);
    expect(cells(row(m, "Global cash available"))).toEqual(["278,000", "291,500", "272,000"]);
    expect(cells(row(m, "All yearly debt payments"))).toEqual(["193,677", "193,677", "193,677"]);
    expect(row(m, "Personal income tax").source).toBe("Line 24");
    expect(row(m, "Owner wages").source).toBe("Form 1120-S, line 7");
    for (const r of m.sections.flatMap((s) => s.rows)) expect(r.source, r.label).not.toBe("");
  });

  it("names every figure the borrower changed", async () => {
    const m = await samplePackage(withChange({}, "depreciation", 2025, 43_900));
    expect(m.changedByBorrower).toEqual(["Depreciation, 2025: the return shows 41,500. The borrower changed it to 43,900."]);
    expect(row(m, "Add back depreciation").changed).toEqual([false, false, true]);
    expect(cells(row(m, "Cash available for debt payments"))).toEqual(["255,000", "270,400", "250,900"]);
  });

  it("the PDF has three pages and carries the same figures", async () => {
    const m = await samplePackage();
    const file = join(mkdtempSync(join(tmpdir(), "lendro-")), "package.pdf");
    writeFileSync(file, await packagePdf(m));
    const pages = await pagesOf(file);
    expect(pages).toHaveLength(3);
    const text = pages.map((p) => p.texts.map((t) => t.text).join(" "));
    for (const expected of ["LOAN REQUEST SUMMARY", "Harbor Street Bakery LLC", "$1,000,000", "$12,940", "1.60x", "1.40x", "$248,500", "Home mortgage", "Paid off by the new loan", "Sales fell 6% from 2024 to 2025", "Page 1 of 3"]) {
      expect(text[0], expected).toContain(expected);
    }
    for (const expected of ["Three-year spread with sources", "Line 14", "1,412,600", "(36,500)", "313,700", "0.95x", "193,677", "No figure read from a return was changed", "Page 2 of 3"]) {
      expect(text[1], expected).toContain(expected);
    }
    for (const expected of ["through October 2026", "$1,214,000", "None. Every figure from a return is shown as filed.", "SBA SOP 50 10 8.1", "Page 3 of 3"]) {
      expect(text[2], expected).toContain(expected);
    }
  });

  it("the PDF survives letters the built-in font does not have", async () => {
    const m = await samplePackage({}, { ...SAMPLE_FORM, businessName: "Café Łódź 🍞 “Bakery”", purpose: "Señor’s oven — new" });
    const bytes = await packagePdf(m);
    expect(bytes.length).toBeGreaterThan(2_000);
  });

  it("the Excel file has four sheets, the same figures, and formulas for the calculated lines", async () => {
    const m = await samplePackage();
    const zip = unzipSync(packageXlsx(m));
    expect(Object.keys(zip).sort()).toEqual([
      "[Content_Types].xml",
      "_rels/.rels",
      "xl/_rels/workbook.xml.rels",
      "xl/styles.xml",
      "xl/workbook.xml",
      "xl/worksheets/sheet1.xml",
      "xl/worksheets/sheet2.xml",
      "xl/worksheets/sheet3.xml",
      "xl/worksheets/sheet4.xml",
    ]);
    expect(strFromU8(zip["xl/workbook.xml"]!)).toContain('<sheet name="Spread" sheetId="2"');
    const spread = strFromU8(zip["xl/worksheets/sheet2.xml"]!);
    expect(spread).toContain("<v>1412600</v>");
    expect(spread).toContain("Line 14");
    // Cash available = income + depreciation + interest, as a formula pointing at those rows, with its value.
    expect(spread).toMatch(/<f>E(\d+)\+E(\d+)\+E(\d+)<\/f><v>248500<\/v>/);
    // Debt to worth = liabilities / equity.
    expect(spread).toMatch(/<f>E\d+\/E\d+<\/f><v>0\.95\d+<\/v>/);
    const summary = strFromU8(zip["xl/worksheets/sheet1.xml"]!);
    expect(summary).toContain("Harbor Street Bakery LLC");
    expect(summary).toContain("<f>IF(B6=0,");
    expect(strFromU8(zip["xl/worksheets/sheet3.xml"]!)).toContain("Paid off by the new loan");
  });
});

describe("the package for returns typed by hand", () => {
  it("gives the same answer as the files, and says the borrower entered the numbers", async () => {
    const files: ReadFile[] = [];
    for (const year of [2023, 2024, 2025]) {
      files.push(readFile(await pagesOf(`${returns}harbor-street-bakery-1120s-${year}-form-fields.pdf`)));
      files.push(readFile(await pagesOf(`${returns}harbor-street-owner-1040-${year}-form-fields.pdf`)));
    }
    const fromFiles = buildReview(files);
    const review = buildReview([2023, 2024, 2025].map((year) => typedReturn("1120-S", year)));
    // The owner types every number the files held.
    let changes: Changes = {};
    for (const row of fromFiles.rows) {
      for (const year of fromFiles.years) {
        const amount = valueOf(fromFiles, {}, row.id, year);
        if (amount !== null) changes = withChange(changes, row.id, year, amount);
      }
    }
    const inputs = checkInputs(SAMPLE_FORM, yearFigures(review, changes)!)!;
    const m = buildPackage({ review, changes, form: SAMPLE_FORM, inputs, result: runCheck(inputs), today: new Date(2026, 11, 8) });
    expect(shown(m.headline.businessCoverage, "times")).toBe("1.60x");
    expect(shown(m.headline.globalCoverage, "times")).toBe("1.40x");
    expect(m.headline.cashAvailable).toBe(248_500);
    expect(m.changedByBorrower.length).toBeGreaterThan(0);
    expect((await packagePdf(m)).length).toBeGreaterThan(1000);
    expect(packageXlsx(m).length).toBeGreaterThan(1000);
  });
});
