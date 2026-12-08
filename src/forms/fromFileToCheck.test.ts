import { describe, expect, it } from "vitest";
import { runCheck } from "../engine/check";
import { harborStreetBakery as bakery } from "../engine/testdata/harborStreetBakery";
import { pagesOf } from "../testing/pdf";
import { readFile } from "./readFile";
import { toYearFigures, yearFromCCorporation, yearFromSCorporation, yearFromSoleProprietor } from "./yearFigures";

const returns = "tests/fixtures/returns/";
const shown = (value: number | null) => (value === null ? null : Math.round(value * 100) / 100);

describe.each(["form-fields", "printed-text"])("from a dropped file to the check's answer, %s copy", (kind) => {
  it("S corporation: the sample return gives the approved design's 2025 coverage", async () => {
    const file = readFile(await pagesOf(`${returns}harbor-street-bakery-1120s-2025-${kind}.pdf`));
    if (file.kind !== "1120-S") throw new Error(`read as ${file.kind}`);

    const year = yearFromSCorporation(file.result.page1!, null);
    expect(year.year).toBe(2025);
    expect(year.cashAvailable).toBe(248_500);
    expect(year.ownerWages).toBe(96_000);
    // No Form 1040 was dropped, so personal tax is asked for and the check does not run on a guess.
    expect(year.toAsk).toEqual(["the owners' personal income tax"]);
    expect(toYearFigures(year)).toBeNull();

    // The owner types it: 36,500, as in the design.
    const figures = toYearFigures({ ...year, personalIncomeTax: bakery.years[2025].personalIncomeTax })!;
    const result = runCheck({
      loan: bakery.loan,
      years: [figures],
      livingCosts: bakery.livingCosts,
      continuingBusinessDebtAnnualPayments: 0,
      householdDebtAnnualPayments: 38_400,
    });
    expect(shown(result.years[0]!.businessCoverage)).toBe(1.6);
    expect(shown(result.years[0]!.globalCoverage)).toBe(1.4);
    expect(result.largestLoan).toEqual({ atSbaMinimum: 1_390_000, atBankTarget: 1_280_000 });
  });

  it("C corporation: the corporation's own tax lowers the cash available", async () => {
    const file = readFile(await pagesOf(`${returns}harbor-street-bakery-1120-2025-${kind}.pdf`));
    if (file.kind !== "1120") throw new Error(`read as ${file.kind}`);
    const year = yearFromCCorporation(file.result.page1!, null);
    // 184,200 + 41,500 + 22,800 - 38,682 = 209,818.
    expect(year.cashAvailable).toBe(209_818);
    expect(year.ownerWages).toBe(96_000);
    expect(year.grossReceipts).toBe(1_412_600);
  });

  it("sole proprietor: Schedule C and Form 1040 together leave nothing to ask", async () => {
    const pages = [
      ...(await pagesOf(`${returns}sample-owner-1040-2025-${kind}.pdf`)),
      ...(await pagesOf(`${returns}sample-owner-schedule-c-2025-${kind}.pdf`)),
    ];
    const file = readFile(pages);
    if (file.kind !== "1040") throw new Error(`read as ${file.kind}`);
    const year = yearFromSoleProprietor(file.result.scheduleCs[0]!, file.result.form1040);
    expect(year.toAsk).toEqual([]);
    // 93,400 + 12,400 + 6,300 + 2,900 = 115,000. Household wages 48,000. Total tax 24,733.
    expect(toYearFigures(year)).toEqual({ year: 2025, cashAvailable: 115_000, ownerWages: 48_000, personalIncomeTax: 24_733 });

    // A $300,000 loan at 9.5% over 10 years: payments 46,583 a year. 115,000 / 46,583 = 2.47.
    // With the household: (115,000 + 48,000 - 24,733 - 36,000) / 46,583 = 2.20.
    const result = runCheck({
      loan: { amount: 300_000, annualRatePercent: 9.5, termYears: 10 },
      years: [toYearFigures(year)!],
      livingCosts: 36_000,
      continuingBusinessDebtAnnualPayments: 0,
      householdDebtAnnualPayments: 0,
    });
    expect(Math.round(result.newLoanAnnualPayments)).toBe(46_583);
    expect(shown(result.years[0]!.businessCoverage)).toBe(2.47);
    expect(shown(result.years[0]!.globalCoverage)).toBe(2.2);
    expect(result.sbaMinimum).toBe(1.1);
  });
});

describe("sorting dropped files", () => {
  it("names each kind of return", async () => {
    const kind = async (path: string) => readFile(await pagesOf(path)).kind;
    expect(await kind(`${returns}harbor-street-bakery-1120s-k1-2025-form-fields.pdf`)).toBe("1120-S");
    expect(await kind(`${returns}sample-owner-schedule-e-2025-printed-text.pdf`)).toBe("1040");
    expect(await kind("tests/fixtures/irs-blank/2025/f1065.pdf")).toBe("1065");
    expect(await kind(`${returns}harbor-street-bakery-1065-2025-printed-text.pdf`)).toBe("1065");
    expect(await kind("tests/fixtures/irs-blank/2025/f1065sk1.pdf")).toBe("1065");
    expect(await kind("tests/fixtures/irs-blank/2025/f4562.pdf")).toBe("4562");
    expect(await kind("tests/fixtures/irs-blank/2025/f1040s1.pdf")).toBe("other");
  });

  it("a file with no text is a scan, and a missing box on Schedule C is not counted as zero", () => {
    expect(readFile([{ pageNumber: 1, fields: [], texts: [] }]).kind).toBe("scan");
    expect(readFile([]).kind).toBe("scan");
    const year = yearFromSoleProprietor(
      { taxYear: 2025, lines: { netProfit: { amount: 50_000, source: { form: "1040 Schedule C", pageNumber: 1, printedLine: "31", fieldName: "", rowText: "" } } }, missing: ["depreciation"] },
      null,
    );
    expect(year.cashAvailable).toBeNull();
    expect(year.toAsk).toContain("the business's income, depreciation and interest");
  });
});
