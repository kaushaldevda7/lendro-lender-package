import { describe, expect, it } from "vitest";
import { cashAvailableFromCCorporationReturn } from "../engine/cashAvailable";
import { pagesOf, truthOf } from "../testing/pdf";
import { isF1120File, readF1120Return } from "./f1120";
import { isF1120SFile } from "./f1120sReturn";

const returns = "tests/fixtures/returns/";

interface Truth {
  taxYear: number;
  lines: Record<string, number>;
  scheduleL: Record<string, { beginningOfYear: number; endOfYear: number }>;
  totalLiabilities: { beginningOfYear: number; endOfYear: number };
}

describe.each(["form-fields", "printed-text"])("Form 1120, %s copy of the made-up sample", (kind) => {
  it("matches the truth file and leaves nothing to ask", async () => {
    const truth = truthOf<Truth>(`${returns}harbor-street-bakery-1120-2025.truth.json`);
    const pages = await pagesOf(`${returns}harbor-street-bakery-1120-2025-${kind}.pdf`);
    expect(pages.some((p) => p.fields.length > 0)).toBe(kind === "form-fields");
    expect(isF1120File(pages)).toBe(true);
    expect(isF1120SFile(pages)).toBe(false);

    const found = readF1120Return(pages);
    expect(found.toAsk).toEqual([]);
    const lines = found.page1!.lines;
    expect(found.page1!.taxYear).toBe(truth.taxYear);
    expect(lines.grossReceipts?.amount).toBe(truth.lines["1a"]);
    expect(lines.officerCompensation?.amount).toBe(truth.lines["12"]);
    expect(lines.interest?.amount).toBe(truth.lines["18"]);
    expect(lines.depreciation?.amount).toBe(truth.lines["20"]);
    expect(lines.taxableIncomeBeforeLossDeduction?.amount).toBe(truth.lines["28"]);
    expect(lines.totalTax?.amount).toBe(truth.lines["31"]);
    expect(lines.totalTax?.source.printedLine).toBe("31");

    expect(found.scheduleL!.rows.totalAssets).toEqual(truth.scheduleL["15"]);
    expect(found.scheduleL!.rows.debtDueAfterOneYear).toEqual(truth.scheduleL["20"]);
    expect(found.scheduleL!.totalLiabilities).toEqual(truth.totalLiabilities);

    // Hand-worked: 184,200 + 41,500 + 22,800 - 38,682 = 209,818.
    expect(
      cashAvailableFromCCorporationReturn({
        businessIncome: lines.taxableIncomeBeforeLossDeduction!.amount,
        depreciation: lines.depreciation!.amount,
        interest: lines.interest!.amount,
        incomeTax: lines.totalTax!.amount,
      }),
    ).toBe(209_818);
  });
});

describe("Form 1120, other files", () => {
  it("a blank return asks for every line and counts nothing as zero", async () => {
    const found = readF1120Return(await pagesOf("tests/fixtures/irs-blank/2025/f1120.pdf"));
    expect(found.page1!.taxYear).toBe(2025);
    expect(found.toAsk).toEqual([
      "page 1: grossReceipts",
      "page 1: officerCompensation",
      "page 1: interest",
      "page 1: depreciation",
      "page 1: taxableIncomeBeforeLossDeduction",
      "page 1: totalTax",
      "balance sheet: totalAssets",
    ]);
  });

  it("an S corporation return or a partnership return is not a Form 1120", async () => {
    expect(isF1120File(await pagesOf(`${returns}harbor-street-bakery-1120s-2025-form-fields.pdf`))).toBe(false);
    expect(isF1120File(await pagesOf("tests/fixtures/irs-blank/2025/f1065.pdf"))).toBe(false);
  });
});
