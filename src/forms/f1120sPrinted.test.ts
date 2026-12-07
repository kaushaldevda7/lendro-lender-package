import { describe, expect, it } from "vitest";
import { pagesOf, truthOf } from "../testing/pdf";
import { readF1120SReturn } from "./f1120sReturn";

const returns = "tests/fixtures/returns/";

interface ReturnTruth {
  taxYear: number;
  lines: Record<string, number>;
  scheduleL: Record<string, { beginningOfYear: number; endOfYear: number }>;
  totalLiabilities: { beginningOfYear: number; endOfYear: number };
}
interface K1Truth {
  taxYear: number;
  allocationPercent: number;
  ordinaryBusinessIncome: number;
  distributions: number;
}

describe("Form 1120-S printed as plain text, with no form fields", () => {
  it("reads the same numbers as the form-field copy of the sample return", async () => {
    const printed = await pagesOf(`${returns}harbor-street-bakery-1120s-2025-printed-text.pdf`);
    const fields = await pagesOf(`${returns}harbor-street-bakery-1120s-2025-form-fields.pdf`);
    expect(printed.every((p) => p.fields.length === 0)).toBe(true);

    const a = readF1120SReturn(printed);
    const b = readF1120SReturn(fields);
    expect(a.toAsk).toEqual([]);
    expect(a.page1?.taxYear).toBe(b.page1?.taxYear);
    const amounts = (r: typeof a) => Object.entries(r.page1!.lines).map(([name, line]) => [name, line.amount]);
    expect(amounts(a)).toEqual(amounts(b));
    expect(amounts(a)).toHaveLength(5);
    expect(a.scheduleL?.rows).toEqual(b.scheduleL?.rows);
    expect(a.scheduleL?.totalLiabilities).toEqual(b.scheduleL?.totalLiabilities);
  });

  it("matches the truth file line by line", async () => {
    const truth = truthOf<ReturnTruth>(`${returns}harbor-street-bakery-1120s-2025.truth.json`);
    const found = readF1120SReturn(await pagesOf(`${returns}harbor-street-bakery-1120s-2025-printed-text.pdf`));
    const lines = found.page1!.lines;
    expect(found.page1!.taxYear).toBe(truth.taxYear);
    expect(lines.grossReceipts?.amount).toBe(truth.lines["1a"]);
    expect(lines.officerCompensation?.amount).toBe(truth.lines["7"]);
    expect(lines.interest?.amount).toBe(truth.lines["13"]);
    expect(lines.depreciation?.amount).toBe(truth.lines["14"]);
    expect(lines.ordinaryBusinessIncome?.amount).toBe(truth.lines["22"]);
    expect(lines.depreciation?.source.fieldName).toBe("");
    expect(found.scheduleL!.rows.totalAssets).toEqual(truth.scheduleL["15"]);
    expect(found.scheduleL!.rows.debtDueAfterOneYear).toEqual(truth.scheduleL["20"]);
    expect(found.scheduleL!.rows.loansFromShareholders).toEqual({ beginningOfYear: null, endOfYear: null });
    expect(found.scheduleL!.totalLiabilities).toEqual(truth.totalLiabilities);
  });

  it("reads the printed K-1", async () => {
    const truth = truthOf<K1Truth>(`${returns}harbor-street-bakery-1120s-k1-2025.truth.json`);
    const found = readF1120SReturn(await pagesOf(`${returns}harbor-street-bakery-1120s-k1-2025-printed-text.pdf`));
    expect(found.k1s).toEqual([
      {
        taxYear: truth.taxYear,
        allocationPercent: truth.allocationPercent,
        ordinaryBusinessIncome: truth.ordinaryBusinessIncome,
        distributions: truth.distributions,
        missing: [],
      },
    ]);
  });
});
