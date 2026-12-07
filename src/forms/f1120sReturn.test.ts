import { describe, expect, it } from "vitest";
import { cashAvailableFromReturn } from "../engine/cashAvailable";
import { harborStreetBakery } from "../engine/testdata/harborStreetBakery";
import { pagesOf } from "../testing/pdf";
import { isF1120SFile, readF1120SReturn } from "./f1120sReturn";

const returns = "tests/fixtures/returns/";

describe("Form 1120-S, the whole file", () => {
  it("reads the sample return and K-1 together, with nothing left to ask", async () => {
    const pages = [
      ...(await pagesOf(`${returns}harbor-street-bakery-1120s-2025-form-fields.pdf`)),
      ...(await pagesOf(`${returns}harbor-street-bakery-1120s-k1-2025-form-fields.pdf`)),
    ];
    expect(isF1120SFile(pages)).toBe(true);
    const found = readF1120SReturn(pages);

    expect(found.toAsk).toEqual([]);
    expect(found.page1?.taxYear).toBe(2025);
    expect(found.k1s).toHaveLength(1);
    expect(found.scheduleL?.totalLiabilities.endOfYear).toBe(298_700);

    // From the file to the design's figure: 184,200 + 41,500 + 22,800 = 248,500.
    const lines = found.page1!.lines;
    const cash = cashAvailableFromReturn({
      businessIncome: lines.ordinaryBusinessIncome!.amount,
      depreciation: lines.depreciation!.amount,
      interest: lines.interest!.amount,
    });
    expect(cash).toBe(harborStreetBakery.years[2025].cashAvailable);
  });

  it("a K-1 on its own is recognised, and the return is asked for", async () => {
    const pages = await pagesOf(`${returns}harbor-street-bakery-1120s-k1-2025-form-fields.pdf`);
    expect(isF1120SFile(pages)).toBe(true);
    const found = readF1120SReturn(pages);
    expect(found.k1s).toHaveLength(1);
    expect(found.toAsk).toEqual(["page 1 of Form 1120-S", "the balance sheet (Schedule L)"]);
  });

  it("a blank return asks for every line, and counts nothing as zero", async () => {
    const found = readF1120SReturn(await pagesOf("tests/fixtures/irs-blank/2025/f1120s.pdf"));
    expect(found.toAsk).toEqual([
      "page 1: grossReceipts",
      "page 1: officerCompensation",
      "page 1: interest",
      "page 1: depreciation",
      "page 1: ordinaryBusinessIncome",
      "balance sheet: totalAssets",
    ]);
  });

  it("another form is not a 1120-S file", async () => {
    expect(isF1120SFile(await pagesOf("tests/fixtures/irs-blank/2025/f1065.pdf"))).toBe(false);
    expect(isF1120SFile(await pagesOf("tests/fixtures/irs-blank/2025/f1040.pdf"))).toBe(false);
  });
});
