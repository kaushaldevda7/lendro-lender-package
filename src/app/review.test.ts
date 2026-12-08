import { describe, expect, it } from "vitest";
import { runCheck } from "../engine/check";
import { readFile, type ReadFile } from "../forms/readFile";
import { pagesOf } from "../testing/pdf";
import { buildReview, cashAvailable, distributions, isChanged, printedWords, money, stillNeeded, typedAmount, valueOf, withChange, yearFigures } from "./review";

const returns = "tests/fixtures/returns/";
const file = async (name: string): Promise<ReadFile> => readFile(await pagesOf(returns + name));

async function sampleCompany(): Promise<ReadFile[]> {
  const files: ReadFile[] = [];
  for (const year of [2025, 2023, 2024]) {
    files.push(await file(`harbor-street-bakery-1120s-${year}-form-fields.pdf`));
    files.push(await file(`harbor-street-bakery-1120s-k1-${year}-form-fields.pdf`));
    files.push(await file(`harbor-street-owner-1040-${year}-form-fields.pdf`));
  }
  return files;
}

describe("the Review table", () => {
  it("lays out the sample company's three years as in the approved design", async () => {
    const review = buildReview(await sampleCompany());
    expect(review.businessKind).toBe("S corporation");
    expect(review.years).toEqual([2023, 2024, 2025]);
    expect(review.notes).toEqual([]);

    const amounts = Object.fromEntries(review.rows.map((r) => [r.id, review.years.map((y) => r.cells[y]!.amount)]));
    expect(amounts).toEqual({
      grossReceipts: [1_455_000, 1_502_800, 1_412_600],
      officerCompensation: [96_000, 96_000, 96_000],
      interest: [27_400, 25_100, 22_800],
      depreciation: [46_200, 44_000, 41_500],
      businessIncome: [181_400, 201_300, 184_200],
      totalAssets: [571_300, 598_100, 612_400],
      totalLiabilities: [339_800, 321_500, 298_700],
      wages: [96_000, 96_000, 96_000],
      personalTax: [37_000, 38_900, 36_500],
    });
    expect(review.rows.find((r) => r.id === "depreciation")!.cells[2025]!.where).toBe("Form 1120-S (2025), page 1, line 14");
    expect(review.rows.find((r) => r.id === "personalTax")!.cells[2025]!.where).toBe("Form 1040 (2025), page 2, line 24");
    expect(stillNeeded(review, {})).toEqual([]);
  });

  it("gives the design's coverage once the loan is added", async () => {
    const review = buildReview(await sampleCompany());
    const years = yearFigures(review, {})!;
    const result = runCheck({
      loan: { amount: 1_000_000, annualRatePercent: 9.5, termYears: 10 },
      years,
      livingCosts: 36_000,
      continuingBusinessDebtAnnualPayments: 0,
      householdDebtAnnualPayments: 38_400,
    });
    const shown = (v: number | null) => Math.round(v! * 100) / 100;
    expect(result.years.map((y) => shown(y.businessCoverage))).toEqual([1.6, 1.74, 1.64]);
    expect(result.years.map((y) => shown(y.globalCoverage))).toEqual([1.4, 1.51, 1.44]);
  });

  it("asks for what is missing, and does not run the check on a guess", async () => {
    // The 2025 business return alone: no personal return, so personal tax is not known.
    const review = buildReview([await file("harbor-street-bakery-1120s-2025-form-fields.pdf")]);
    expect(review.years).toEqual([2025]);
    expect(review.notes).toEqual(["A lender asks for three years of returns. One year was added."]);
    expect(stillNeeded(review, {})).toEqual([{ id: "personalTax", label: "Personal income tax", year: 2025 }]);
    expect(yearFigures(review, {})).toBeNull();

    const typed = withChange({}, "personalTax", 2025, 36_500);
    expect(stillNeeded(review, typed)).toEqual([]);
    expect(yearFigures(review, typed)).toEqual([{ year: 2025, cashAvailable: 248_500, ownerWages: 96_000, personalIncomeTax: 36_500 }]);
  });

  it("keeps a user's change apart from what was read", async () => {
    const review = buildReview([await file("harbor-street-bakery-1120s-2025-form-fields.pdf")]);
    const changed = withChange({}, "depreciation", 2025, 43_900);
    expect(valueOf(review, changed, "depreciation", 2025)).toBe(43_900);
    expect(isChanged(changed, "depreciation", 2025)).toBe(true);
    expect(review.rows.find((r) => r.id === "depreciation")!.cells[2025]!.amount).toBe(41_500);
    // 184,200 + 43,900 + 22,800 = 250,900.
    expect(cashAvailable(review, changed, 2025)).toBe(250_900);
    // Clearing the box goes back to what was read.
    expect(valueOf(review, withChange(changed, "depreciation", 2025, null), "depreciation", 2025)).toBe(41_500);
  });

  it("C corporation and sole proprietor use their own rows", async () => {
    const corp = buildReview([await file("harbor-street-bakery-1120-2025-printed-text.pdf")]);
    expect(corp.businessKind).toBe("C corporation");
    expect(cashAvailable(corp, {}, 2025)).toBe(209_818);

    const sole = buildReview([await file("sample-owner-1040-2025-form-fields.pdf"), await file("sample-owner-schedule-c-2025-form-fields.pdf")]);
    expect(sole.businessKind).toBe("sole proprietor");
    expect(yearFigures(sole, {})).toEqual([{ year: 2025, cashAvailable: 115_000, ownerWages: 48_000, personalIncomeTax: 24_733 }]);
  });

  it("partnership: Form 1065 gives cash available and the partners' guaranteed payments", async () => {
    const review = buildReview([await file("harbor-street-bakery-1065-2025-form-fields.pdf")]);
    expect(review.businessKind).toBe("partnership");
    // 184,200 + 41,500 + 22,800 = 248,500. Guaranteed payments 96,000. Liabilities 313,700.
    expect(cashAvailable(review, {}, 2025)).toBe(248_500);
    expect(valueOf(review, {}, "officerCompensation", 2025)).toBe(96_000);
    expect(valueOf(review, {}, "totalLiabilities", 2025)).toBe(313_700);
    expect(stillNeeded(review, {})).toEqual([{ id: "personalTax", label: "Personal income tax", year: 2025 }]);
    expect(yearFigures(review, withChange({}, "personalTax", 2025, 30_000))).toEqual([
      { year: 2025, cashAvailable: 248_500, ownerWages: 96_000, personalIncomeTax: 30_000 },
    ]);
  });

  it("reads each owner's share from the K-1s and checks them against the return", async () => {
    const review = buildReview(await sampleCompany());
    expect(review.owners[2025]).toEqual([{ percent: 100, income: 184_200, distributions: 120_000 }]);
    expect(distributions(review, 2024)).toBe(130_000);
    expect(review.notes).toEqual([]);

    // Two partners, 60% and 40%: 110,520 + 73,680 = 184,200, which is the return's income, so there is no note about it.
    const partners = buildReview([
      await file("harbor-street-bakery-1065-2025-form-fields.pdf"),
      await file("harbor-street-bakery-1065-k1-partner-one-2025-form-fields.pdf"),
      await file("harbor-street-bakery-1065-k1-partner-two-2025-form-fields.pdf"),
    ]);
    expect(partners.owners[2025]!.map((o) => o.percent)).toEqual([60, 40]);
    expect(partners.notes.some((n) => n.includes("add up to"))).toBe(false);

    // One partner's K-1 alone does not cover the business, so nothing is concluded from it.
    const one = buildReview([
      await file("harbor-street-bakery-1065-2025-form-fields.pdf"),
      await file("harbor-street-bakery-1065-k1-partner-one-2025-form-fields.pdf"),
    ]);
    expect(distributions(one, 2025)).toBeNull();

    // A K-1 from another year's income: the 2024 K-1 (201,300) against the 2025 return (184,200) is not compared,
    // because each K-1 is filed under its own tax year.
    const mixed = buildReview([
      await file("harbor-street-bakery-1120s-2025-form-fields.pdf"),
      await file("harbor-street-bakery-1120s-k1-2024-form-fields.pdf"),
    ]);
    expect(mixed.notes.some((n) => n.includes("add up to"))).toBe(false);
  });

  it("says when the K-1 and the return disagree, and when the K-1 is for part of the business", () => {
    const line = (amount: number) => ({ amount, source: { form: "1120-S" as const, pageNumber: 1, printedLine: "22", fieldName: "", rowText: "" } });
    const make = (percent: number, income: number): ReadFile => ({
      kind: "1120-S",
      result: {
        page1: { taxYear: 2025, lines: { ordinaryBusinessIncome: line(100_000), depreciation: line(0), interest: line(0), officerCompensation: line(0) }, missing: [] },
        scheduleL: null,
        k1s: [{ taxYear: 2025, allocationPercent: percent, ordinaryBusinessIncome: income, distributions: 150_000, missing: [] }],
        toAsk: [],
      },
    });
    expect(buildReview([make(100, 90_000)]).notes).toContain(
      "For 2025, the K-1s add up to 90,000 of income but the return shows 100,000. Check that the files belong together.",
    );
    expect(buildReview([make(50, 50_000)]).notes).toContain(
      "The 2025 K-1 shows a 50% share. The check counts the whole business and one owner's household for now.",
    );
    const whole = buildReview([make(100, 100_000)]);
    expect(distributions(whole, 2025)).toBe(150_000);
  });

  it("points out when Form 4562 and the return show different depreciation, and changes nothing", async () => {
    const files = [...(await sampleCompany()), await file("harbor-street-bakery-4562-2025-form-fields.pdf")];
    const review = buildReview(files);
    const expected = "For 2025, depreciation is 41,500 on Form 1120-S and 43,900 on Form 4562. The check uses 41,500.";
    expect(review.depreciationDifferences).toEqual([expected]);
    expect(review.notes).toEqual([expected]);
    expect(valueOf(review, {}, "depreciation", 2025)).toBe(41_500);
    expect(cashAvailable(review, {}, 2025)).toBe(248_500);

    // The same total on both, or no Form 4562, or two of them for one year: nothing is said.
    expect(buildReview(await sampleCompany()).depreciationDifferences).toEqual([]);
    const twice = buildReview([...files, await file("harbor-street-bakery-4562-2025-printed-text.pdf")]);
    expect(twice.depreciationDifferences).toEqual([]);
  });

  it("says so when nothing usable was added, or a year is missing in the middle", async () => {
    expect(buildReview([{ kind: "scan" }, { kind: "other" }]).notes).toEqual([
      "No business return was read yet. Add Form 1120-S, Form 1065, Form 1120 or Schedule C.",
    ]);
    const gap = buildReview([
      await file("harbor-street-bakery-1120s-2025-form-fields.pdf"),
      await file("harbor-street-bakery-1120s-2023-form-fields.pdf"),
    ]);
    expect(gap.notes).toContain("The return for 2024 is missing.");
    const twice = buildReview([
      await file("harbor-street-bakery-1120s-2025-form-fields.pdf"),
      await file("harbor-street-bakery-1120s-2025-printed-text.pdf"),
    ]);
    expect(twice.notes).toContain("Two business returns for 2025 were added. The first one is used.");
  });

  it("shows the words printed on the form line a number came from", async () => {
    const review = buildReview(await sampleCompany());
    const cell = (id: string, year: number) => review.rows.find((r) => r.id === id)!.cells[year]!;
    expect(cell("depreciation", 2025).printed).toBe("14 Depreciation from Form 4562 not claimed on Form 1125-A or elsewhere on return (attach Form 4562)");
    expect(cell("interest", 2023).printed).toBe("13 Interest (see instructions)");
    expect(cell("personalTax", 2025).printed).toBe("total tax");
    // The balance sheet total is added up from several lines, so there is no single line to show.
    expect(cell("totalLiabilities", 2025).printed).toBeUndefined();
  });

  it("cleans a form line for showing: no dot leaders, no typed amounts, no repeated line number", () => {
    expect(printedWords("7 Compensation of officers (see instructions—attach Form 1125-E) . . . . . . 7")).toBe(
      "7 Compensation of officers (see instructions—attach Form 1125-E)",
    );
    expect(printedWords("13 Interest (see instructions) 13 22,800")).toBe("13 Interest (see instructions)");
    expect(printedWords("1 a Gross receipts or sales 1,412,600 b Less returns and allowances 0 c Balance 1c 1,412,600")).toBe(
      "1 a Gross receipts or sales b Less returns and allowances 0 c Balance 1c",
    );
    expect(printedWords("22 Ordinary business income (loss). Subtract line 21 from line 6 . . . 22 (18,400)")).toBe(
      "22 Ordinary business income (loss). Subtract line 21 from line 6",
    );
    expect(printedWords("")).toBe("");
  });

  it("shows money the way a return does, and reads what a user types", () => {
    expect(money(1_412_600)).toBe("1,412,600");
    expect(money(-18_400)).toBe("(18,400)");
    expect(money(0)).toBe("0");
    expect(typedAmount("43,900")).toBe(43_900);
    expect(typedAmount(" $1,250.50 ")).toBe(1250.5);
    expect(typedAmount("(18,400)")).toBe(-18_400);
    expect(typedAmount("")).toBeNull();
    expect(typedAmount("about 5k")).toBeUndefined();
  });
});
