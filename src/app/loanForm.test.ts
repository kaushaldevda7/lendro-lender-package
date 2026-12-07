import { describe, expect, it } from "vitest";
import { runCheck } from "../engine/check";
import { readFile, type ReadFile } from "../forms/readFile";
import { pagesOf } from "../testing/pdf";
import { checkInputs, EMPTY_FORM, loanProblems, paymentsKept, SAMPLE_FORM } from "./loanForm";
import { coverageStatus, lenderQuestions, shortDollars } from "./questions";
import { buildReview, withChange, yearFigures } from "./review";

const returns = "tests/fixtures/returns/";

async function sampleReview() {
  const files: ReadFile[] = [];
  for (const year of [2023, 2024, 2025]) {
    files.push(readFile(await pagesOf(`${returns}harbor-street-bakery-1120s-${year}-form-fields.pdf`)));
    files.push(readFile(await pagesOf(`${returns}harbor-street-owner-1040-${year}-form-fields.pdf`)));
  }
  return buildReview(files);
}

describe("the Loan step", () => {
  it("the sample answers give the design's payments: equipment loan paid off, 3,200 a month of household debt kept", () => {
    expect(paymentsKept(SAMPLE_FORM, true)).toBe(0);
    expect(paymentsKept(SAMPLE_FORM, false)).toBe(3_200);
    expect(loanProblems(SAMPLE_FORM)).toEqual([]);
  });

  it("an empty form says what to enter, and gives no inputs", () => {
    expect(loanProblems(EMPTY_FORM)).toEqual([
      "Enter the loan amount.",
      "Enter the interest rate as a percentage, such as 9.5.",
      "Enter the term in years.",
    ]);
    expect(checkInputs(EMPTY_FORM, [])).toBeNull();
  });

  it("a payment that is not a number is named, never counted as zero", () => {
    const form = { ...SAMPLE_FORM, loans: [{ name: "Truck", pay: "about 600", paidOff: false, business: true }] };
    expect(loanProblems(form)).toEqual(["Loan 1: the monthly payment is not a number."]);
    expect(checkInputs(form, [])).toBeNull();
  });

  it("a business loan that stays in place lowers business coverage", async () => {
    const review = await sampleReview();
    const years = yearFigures(review, {})!;
    const kept = { ...SAMPLE_FORM, loans: [{ name: "Equipment loan", pay: "2,150", paidOff: false, business: true }] };
    const inputs = checkInputs(kept, years)!;
    expect(inputs.continuingBusinessDebtAnnualPayments).toBe(25_800);
    // 248,500 / (155,277 + 25,800) = 1.37.
    const result = runCheck(inputs);
    expect(Math.round(result.years[0]!.businessCoverage! * 100) / 100).toBe(1.37);
  });

  it("the other business is counted only when the box is ticked", async () => {
    const years = yearFigures(await sampleReview(), {})!;
    const withOther = { ...SAMPLE_FORM, other: { has: true, name: "Second shop", cash: "40,000", debt: "25,000" } };
    expect(checkInputs(withOther, years)!.otherBusiness).toEqual({ cashAvailable: 40_000, debtAnnualPayments: 25_000 });
    expect(checkInputs(SAMPLE_FORM, years)!.otherBusiness).toBeUndefined();
    expect(loanProblems({ ...SAMPLE_FORM, other: { has: true, name: "", cash: "", debt: "" } })).toHaveLength(2);
  });
});

describe("the Results step for the sample company", () => {
  it("gives the approved design's headline figures and questions", async () => {
    const review = await sampleReview();
    const result = runCheck(checkInputs(SAMPLE_FORM, yearFigures(review, {})!)!);

    expect(result.years[0]!.businessCoverage!.toFixed(2)).toBe("1.60");
    expect(result.years[0]!.globalCoverage!.toFixed(2)).toBe("1.40");
    expect(coverageStatus(result)).toEqual({ text: "Above 1.25x, a common bank target", tone: "good" });
    expect(shortDollars(result.largestLoan.atBankTarget)).toBe("$1.28M");
    expect(shortDollars(result.largestLoan.atSbaMinimum)).toBe("$1.39M");
    expect(shortDollars(350_000)).toBe("$350k");

    expect(lenderQuestions(review, {}, result)).toEqual([
      "Sales fell 6% from 2024 to 2025. Be ready to explain why.",
      "Cash flow was lower in 2025 than in 2024.",
      "Interest expense points to existing business debt. Have the loan statements ready.",
    ]);
  });

  it("says when the owners took out more than the business earned", () => {
    const line = (amount: number) => ({ amount, source: { form: "1120-S" as const, pageNumber: 1, printedLine: "", fieldName: "", rowText: "" } });
    const review = buildReview([
      {
        kind: "1120-S",
        result: {
          page1: { taxYear: 2025, lines: { ordinaryBusinessIncome: line(100_000), depreciation: line(10_000), interest: line(0), officerCompensation: line(50_000) }, missing: [] },
          scheduleL: null,
          k1s: [{ taxYear: 2025, allocationPercent: 100, ordinaryBusinessIncome: 100_000, distributions: 150_000, missing: [] }],
          toAsk: [],
        },
      },
    ]);
    const changes = withChange({}, "personalTax", 2025, 20_000);
    const result = runCheck(checkInputs({ ...SAMPLE_FORM, amount: "200,000" }, yearFigures(review, changes)!)!);
    expect(lenderQuestions(review, changes, result)).toContain("In 2025 the owners took out $150,000, more than the business's income of $100,000.");
  });

  it("says when coverage is short, and counts numbers the user changed", async () => {
    const review = await sampleReview();
    const changes = withChange({}, "depreciation", 2025, 43_900);
    const big = runCheck(checkInputs({ ...SAMPLE_FORM, amount: "1,500,000" }, yearFigures(review, changes)!)!);
    expect(coverageStatus(big).tone).toBe("warn");
    const questions = lenderQuestions(review, changes, big);
    expect(questions).toContain("Coverage in 2025 is 1.08x, below the SBA minimum of 1.15x. A lender will ask for projections.");
    expect(questions).toContain("1 number was typed or changed by you. A lender will compare it with the returns.");

    const huge = runCheck(checkInputs({ ...SAMPLE_FORM, amount: "2,500,000" }, yearFigures(review, {})!)!);
    expect(coverageStatus(huge)).toEqual({ text: "Cash flow does not cover these payments.", tone: "bad" });
    expect(lenderQuestions(review, {}, huge).some((q) => q.startsWith("Cash flow in 2025 does not cover the payments."))).toBe(true);
  });
});
