import { describe, expect, it } from "vitest";
import { runCheck } from "../engine/check";
import { readFile, type ReadFile } from "../forms/readFile";
import { pagesOf } from "../testing/pdf";
import { buildReview, cashAvailable, isChanged, money, stillNeeded, typedAmount, valueOf, withChange, yearFigures } from "./review";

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
