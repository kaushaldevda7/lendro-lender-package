import { describe, expect, it } from "vitest";
import { cashAvailableFromReturn } from "../engine/cashAvailable";
import { pagesOf, truthOf } from "../testing/pdf";
import { isF1040File, readF1040Return } from "./f1040";
import { isF1120File } from "./f1120";
import { isF1120SFile } from "./f1120sReturn";

const returns = "tests/fixtures/returns/";
const blank = "tests/fixtures/irs-blank/";

interface Truth {
  taxYear: number;
  form1040: Record<string, number>;
  scheduleC: Record<string, number>;
  scheduleE: Record<string, number>;
}

describe.each(["form-fields", "printed-text"])("Form 1040 with Schedules C and E, %s copy of the made-up sample", (kind) => {
  it("matches the truth file and leaves nothing to ask", async () => {
    const truth = truthOf<Truth>(`${returns}sample-owner-1040-2025.truth.json`);
    const pages = [
      ...(await pagesOf(`${returns}sample-owner-1040-2025-${kind}.pdf`)),
      ...(await pagesOf(`${returns}sample-owner-schedule-c-2025-${kind}.pdf`)),
      ...(await pagesOf(`${returns}sample-owner-schedule-e-2025-${kind}.pdf`)),
    ];
    expect(pages.some((p) => p.fields.length > 0)).toBe(kind === "form-fields");
    expect(isF1040File(pages)).toBe(true);

    const found = readF1040Return(pages);
    expect(found.toAsk).toEqual([]);

    const personal = found.form1040!;
    expect(personal.taxYear).toBe(truth.taxYear);
    expect(personal.lines.wages?.amount).toBe(truth.form1040["1z"]);
    expect(personal.lines.totalIncome?.amount).toBe(truth.form1040["9"]);
    expect(personal.lines.adjustedGrossIncome?.amount).toBe(truth.form1040["11a"]);
    expect(personal.lines.totalTax?.amount).toBe(truth.form1040["24"]);
    expect(personal.lines.totalTax?.source.pageNumber).toBe(2);

    expect(found.scheduleCs).toHaveLength(1);
    const business = found.scheduleCs[0]!;
    expect(business.taxYear).toBe(truth.taxYear);
    expect(business.lines.grossReceipts?.amount).toBe(truth.scheduleC["1"]);
    expect(business.lines.depreciation?.amount).toBe(truth.scheduleC["13"]);
    expect(business.lines.mortgageInterest?.amount).toBe(truth.scheduleC["16a"]);
    expect(business.lines.otherInterest?.amount).toBe(truth.scheduleC["16b"]);
    expect(business.lines.netProfit?.amount).toBe(truth.scheduleC["31"]);
    expect(business.lines.depreciation?.source.printedLine).toBe("13");

    // Hand-worked: 93,400 + 12,400 + (6,300 + 2,900) = 115,000.
    const cash = cashAvailableFromReturn({
      businessIncome: business.lines.netProfit!.amount,
      depreciation: business.lines.depreciation!.amount,
      interest: business.lines.mortgageInterest!.amount! + business.lines.otherInterest!.amount!,
    });
    expect(cash).toBe(115_000);

    const rental = found.scheduleE!;
    expect(rental.taxYear).toBe(truth.taxYear);
    expect(rental.missing).toEqual([]);
    expect(rental.lines.rentsReceived?.amount).toBe(truth.scheduleE["23a"]);
    expect(rental.lines.mortgageInterest?.amount).toBe(truth.scheduleE["23c"]);
    expect(rental.lines.depreciation?.amount).toBe(truth.scheduleE["23d"]);
    expect(rental.lines.rentalIncome?.amount).toBe(truth.scheduleE["26"]);
    // Hand-worked for the rented property: 7,800 + 6,200 + 9,400 = 23,400.
    expect(
      cashAvailableFromReturn({
        businessIncome: rental.lines.rentalIncome!.amount,
        depreciation: rental.lines.depreciation!.amount,
        interest: rental.lines.mortgageInterest!.amount,
      }),
    ).toBe(23_400);
    // The 1040 carries both: 48,000 wages + 93,400 business + 7,800 rent = 149,200 total income.
    expect(personal.lines.totalIncome?.amount).toBe(149_200);
  });
});

describe("Form 1040, other files", () => {
  it.each(["2025", "2026"])("a blank %s Form 1040 and Schedule C read as empty, never as zero or as a line number", async (year) => {
    const pages = [
      ...(await pagesOf(`${blank}${year}/f1040.pdf`)),
      ...(await pagesOf(`${blank}${year}/f1040sc.pdf`)),
      ...(await pagesOf(`${blank}${year}/f1040se.pdf`)),
    ];
    const found = readF1040Return(pages);
    expect(found.form1040!.taxYear).toBe(Number(year));
    expect(found.form1040!.missing).toEqual([]);
    expect(Object.values(found.form1040!.lines).map((l) => l.amount)).toEqual([null, null, null, null]);
    expect(found.scheduleCs).toHaveLength(1);
    expect(found.scheduleCs[0]!.missing).toEqual([]);
    expect(Object.values(found.scheduleCs[0]!.lines).map((l) => l.amount)).toEqual([null, null, null, null, null]);
    expect(found.toAsk).toEqual([
      "Form 1040: wages",
      "Form 1040: totalIncome",
      "Form 1040: adjustedGrossIncome",
      "Form 1040: totalTax",
      "Schedule C: grossReceipts",
      "Schedule C: netProfit",
      "Schedule E: rentsReceived",
      "Schedule E: rentalIncome",
    ]);
    expect(found.scheduleE!.taxYear).toBe(Number(year));
    expect(found.scheduleE!.missing).toEqual([]);
  });

  it("Schedule C on its own is recognised, and the 1040 is asked for", async () => {
    const found = readF1040Return(await pagesOf(`${returns}sample-owner-schedule-c-2025-form-fields.pdf`));
    expect(found.scheduleCs).toHaveLength(1);
    expect(found.toAsk).toEqual(["Form 1040"]);
    expect(found.scheduleE).toBeNull();
  });

  it("business returns are not a 1040 file, and a 1040 is not a business return", async () => {
    expect(isF1040File(await pagesOf(`${returns}harbor-street-bakery-1120s-2025-form-fields.pdf`))).toBe(false);
    expect(isF1040File(await pagesOf(`${returns}harbor-street-bakery-1120-2025-form-fields.pdf`))).toBe(false);
    expect(isF1040File(await pagesOf(`${returns}harbor-street-bakery-1120s-k1-2025-form-fields.pdf`))).toBe(false);
    const personal = await pagesOf(`${returns}sample-owner-1040-2025-form-fields.pdf`);
    expect(isF1120File(personal)).toBe(false);
    expect(isF1120SFile(personal)).toBe(false);
  });
});
