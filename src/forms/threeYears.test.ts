import { describe, expect, it } from "vitest";
import { runCheck } from "../engine/check";
import { harborStreetBakery as bakery } from "../engine/testdata/harborStreetBakery";
import { pagesOf, truthOf } from "../testing/pdf";
import { readFile } from "./readFile";
import { toYearFigures, yearFromSCorporation } from "./yearFigures";

const returns = "tests/fixtures/returns/";
const shown = (value: number | null) => (value === null ? null : Math.round(value * 100) / 100);

interface Truth {
  years: Record<
    string,
    {
      form1120S?: Record<string, number>;
      scheduleL?: Record<string, { beginningOfYear: number; endOfYear: number }>;
      k1?: { allocationPercent: number; ordinaryBusinessIncome: number; distributions: number };
      form1040: { wages: number; totalIncome: number; adjustedGrossIncome: number; totalTax: number };
    }
  >;
}

/**
 * The whole made-up loan file: three years of the company's return and K-1, and three years of the owner's
 * personal return, on three different years' form layouts. Read from the files, it must give the approved design.
 */
describe.each(["form-fields", "printed-text"])("the sample company's three years, %s copies", (kind) => {
  it("reads every year and reproduces the approved design", async () => {
    const truth = truthOf<Truth>(`${returns}harbor-street-three-years.truth.json`);
    const figures = [];

    for (const year of [2025, 2024, 2023]) {
      const business = readFile(await pagesOf(`${returns}harbor-street-bakery-1120s-${year}-${kind}.pdf`));
      const k1 = readFile(await pagesOf(`${returns}harbor-street-bakery-1120s-k1-${year}-${kind}.pdf`));
      const personal = readFile(await pagesOf(`${returns}harbor-street-owner-1040-${year}-${kind}.pdf`));
      if (business.kind !== "1120-S" || k1.kind !== "1120-S" || personal.kind !== "1040") {
        throw new Error(`${year}: read as ${business.kind}, ${k1.kind}, ${personal.kind}`);
      }
      expect(business.result.toAsk, `${year}`).toEqual([]);
      expect(personal.result.form1040!.missing, `${year}`).toEqual([]);

      const t = truth.years[String(year)]!;
      const own = personal.result.form1040!;
      expect(own.taxYear).toBe(year);
      expect(own.lines.wages?.amount).toBe(t.form1040.wages);
      expect(own.lines.totalIncome?.amount).toBe(t.form1040.totalIncome);
      expect(own.lines.adjustedGrossIncome?.amount).toBe(t.form1040.adjustedGrossIncome);
      expect(own.lines.totalTax?.amount).toBe(t.form1040.totalTax);

      if (t.form1120S && t.scheduleL && t.k1) {
        const lines = business.result.page1!.lines;
        expect(lines.grossReceipts?.amount).toBe(t.form1120S.grossReceipts);
        expect(lines.officerCompensation?.amount).toBe(t.form1120S.officerCompensation);
        expect(lines.interest?.amount).toBe(t.form1120S.interest);
        expect(lines.depreciation?.amount).toBe(t.form1120S.depreciation);
        expect(lines.ordinaryBusinessIncome?.amount).toBe(t.form1120S.ordinaryBusinessIncome);
        expect(business.result.scheduleL!.rows.totalAssets).toEqual(t.scheduleL.totalAssets);
        expect(business.result.scheduleL!.totalLiabilities).toEqual(t.scheduleL.totalLiabilities);
        expect(k1.result.k1s).toEqual([{ taxYear: year, ...t.k1, missing: [] }]);
      }

      const yearFromFiles = yearFromSCorporation(business.result.page1!, own);
      expect(yearFromFiles.toAsk, `${year}`).toEqual([]);
      figures.push(toYearFigures(yearFromFiles)!);
    }

    expect(figures).toEqual([
      { year: 2025, cashAvailable: 248_500, ownerWages: 96_000, personalIncomeTax: 36_500 },
      { year: 2024, cashAvailable: 270_400, ownerWages: 96_000, personalIncomeTax: 38_900 },
      { year: 2023, cashAvailable: 255_000, ownerWages: 96_000, personalIncomeTax: 37_000 },
    ]);

    const result = runCheck({
      loan: bakery.loan,
      years: figures,
      livingCosts: bakery.livingCosts,
      continuingBusinessDebtAnnualPayments: 0,
      householdDebtAnnualPayments: 38_400,
    });
    expect(result.years.map((y) => shown(y.businessCoverage))).toEqual([1.6, 1.74, 1.64]);
    expect(result.years.map((y) => shown(y.globalCoverage))).toEqual([1.4, 1.51, 1.44]);
    expect(result.largestLoan).toEqual({ atSbaMinimum: 1_390_000, atBankTarget: 1_280_000 });
  });
});
