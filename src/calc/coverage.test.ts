/**
 * The free coverage calculator (/coverage-calculator). Its answers are checked against sums worked by hand,
 * its page against thresholds.ts, and its code against the promise the page makes: nothing typed is sent anywhere.
 */

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { THRESHOLDS } from "../engine/thresholds";
import { calculate, cashFromReturnLines, dollars, problems, SAMPLE, times, type CalculatorForm } from "./coverage";

const page = readFileSync("coverage-calculator.html", "utf8");
const form = (over: Partial<CalculatorForm>): CalculatorForm => ({ cash: "100,000", amount: "300,000", rate: "0", term: "10", otherMonthly: "", ...over });

describe("the sums, against answers worked by hand", () => {
  it("a loan with no interest: $300,000 over 10 years is $2,500 a month, $30,000 a year", () => {
    const r = calculate(form({}))!;
    expect(r.newLoanMonthlyPayment).toBeCloseTo(2_500, 9);
    expect(r.newLoanAnnualPayments).toBeCloseTo(30_000, 9);
    // 100,000 / 30,000
    expect(r.coverage).toBeCloseTo(3.3333333, 6);
    expect(times(r.coverage)).toBe("3.33x");
  });

  it("other business loans that stay are added to the payments: 100,000 / (30,000 + 12 x 1,000)", () => {
    const r = calculate(form({ otherMonthly: "1,000" }))!;
    expect(r.otherAnnualPayments).toBe(12_000);
    expect(r.allAnnualPayments).toBeCloseTo(42_000, 9);
    expect(times(r.coverage)).toBe("2.38x");
  });

  it("the largest loan: 100,000 / 1.25 = 80,000 a year, less 12,000 that stays, is 68,000 a year, which repays $680,000 over 10 years", () => {
    const r = calculate(form({ otherMonthly: "1,000" }))!;
    expect(r.largestLoan.atBankTarget).toBe(680_000);
  });

  it("the made-up sample company gives the figures the check and the numbers page show", () => {
    const r = calculate(SAMPLE)!;
    expect(dollars(r.newLoanMonthlyPayment)).toBe("$12,940");
    expect(dollars(r.newLoanAnnualPayments)).toBe("$155,277");
    expect(times(r.coverage)).toBe("1.60x");
    expect(r.largestLoan.atBankTarget).toBe(1_280_000);
    expect(r.status.text).toBe("Above 1.25x, a common bank target");
  });

  it("with interest, the standard payment: $100,000 at 12% over 1 year is $8,884.88 a month", () => {
    const r = calculate(form({ amount: "100,000", rate: "12", term: "1" }))!;
    expect(r.newLoanMonthlyPayment).toBeCloseTo(8_884.88, 2);
  });
});

describe("where the result stands", () => {
  it("uses SBA's small-loan bar up to its limit and the standard bar above it", () => {
    const limit = THRESHOLDS.sbaSmallLoanLimit.value;
    expect(calculate(form({ amount: String(limit) }))!.sbaMinimum).toBe(THRESHOLDS.sbaSmallLoanMinimumCoverage.value);
    expect(calculate(form({ amount: String(limit + 1) }))!.sbaMinimum).toBe(THRESHOLDS.sbaStandardMinimumCoverage.value);
  });

  it("says each standing in the check's words, and never promises anything", () => {
    // $30,000 a year of payments throughout.
    const at = (cash: string) => calculate(form({ cash }))!;
    expect(at("37,500").standing).toBe("meetsBankTarget"); // 1.25
    expect(at("36,000").status.text).toBe("Above the SBA minimum of 1.10x. Many banks want 1.25x."); // 1.20
    expect(at("31,500").status.text).toBe("Below the SBA minimum of 1.10x. A lender will ask for projections."); // 1.05
    expect(at("27,000").status.text).toBe("Cash flow does not cover these payments."); // 0.90
    for (const cash of ["37,500", "36,000", "31,500", "27,000"]) expect(at(cash).status.text).not.toMatch(/approv|qualif|guarantee/i);
  });

  it("a loss year is worked out, not refused", () => {
    for (const cash of ["-12,000", "(12,000)"]) {
      const r = calculate(form({ cash }))!;
      expect(times(r.coverage)).toBe("-0.40x");
      expect(r.standing).toBe("doesNotCover");
      expect(r.largestLoan).toEqual({ atSbaMinimum: 0, atBankTarget: 0 });
    }
  });
});

describe("a box that is empty or wrong is never counted as zero", () => {
  it("names each box that is missing", () => {
    expect(problems({ cash: "", amount: "", rate: "", term: "", otherMonthly: "" }).map((p) => p.field)).toEqual(["cash", "amount", "rate", "term"]);
    expect(calculate({ cash: "", amount: "", rate: "", term: "", otherMonthly: "" })).toBeNull();
  });

  it("refuses words, a loan of nothing, a rate above 40, a term of nothing or above 40 years, and a negative payment", () => {
    expect(problems(form({ cash: "lots" })).map((p) => p.field)).toEqual(["cash"]);
    expect(problems(form({ amount: "0" })).map((p) => p.field)).toEqual(["amount"]);
    expect(problems(form({ amount: "-5" })).map((p) => p.field)).toEqual(["amount"]);
    expect(problems(form({ rate: "95" })).map((p) => p.field)).toEqual(["rate"]);
    expect(problems(form({ term: "0" })).map((p) => p.field)).toEqual(["term"]);
    expect(problems(form({ term: "0.01" })).map((p) => p.field)).toEqual(["term"]);
    expect(problems(form({ term: "41" })).map((p) => p.field)).toEqual(["term"]);
    expect(problems(form({ otherMonthly: "-200" })).map((p) => p.field)).toEqual(["otherMonthly"]);
    expect(problems(form({ otherMonthly: "n/a" })).map((p) => p.field)).toEqual(["otherMonthly"]);
  });

  it("an empty box for other loans means none, as its label says", () => {
    expect(problems(form({ otherMonthly: "  " }))).toEqual([]);
    expect(calculate(form({ otherMonthly: "" }))!.otherAnnualPayments).toBe(0);
  });

  it("takes amounts the way people type them", () => {
    expect(calculate(form({ cash: "$100,000", amount: "300000" }))!.coverage).toBeCloseTo(100_000 / 30_000, 9);
  });
});

describe("cash available from three lines of a return", () => {
  it("adds business income, depreciation and interest", () => {
    expect(cashFromReturnLines("184,200", "41,500", "22,800")).toBe(248_500);
    expect(cashFromReturnLines("(20,000)", "5,000", "3,000")).toBe(-12_000);
  });

  it("gives nothing until all three hold a number", () => {
    expect(cashFromReturnLines("184,200", "", "22,800")).toBeNull();
    expect(cashFromReturnLines("", "41,500", "22,800")).toBeNull();
    expect(cashFromReturnLines("184,200", "about 40k", "22,800")).toBeNull();
  });
});

describe("the calculator's page", () => {
  it("shows the bars held in thresholds.ts, with their source and the date checked", () => {
    for (const name of ["sbaStandardMinimumCoverage", "sbaSmallLoanMinimumCoverage", "commonBankTargetCoverage"] as const) {
      expect(page).toContain(`>${times(THRESHOLDS[name].value)}</span>`);
    }
    expect(page).toContain(dollars(THRESHOLDS.sbaSmallLoanLimit.value));
    expect(page).toContain("SBA SOP 50 10 8.1, effective 1 October 2026");
    expect(THRESHOLDS.sbaStandardMinimumCoverage.checkedOn).toBe("2026-12-06");
    expect(page).toContain("6 December 2026");
  });

  it("every box has a label, and every part the code writes to is on the page", () => {
    const boxes = [...page.matchAll(/<input id="([^"]+)"/g)].map((m) => m[1]!);
    expect(boxes).toEqual(["cash", "income", "depreciation", "interest", "amount", "rate", "term", "otherMonthly"]);
    for (const id of boxes) expect(page, id).toContain(`<label for="${id}">`);
    const code = readFileSync("src/calc/coveragePage.ts", "utf8");
    const asked = [...code.matchAll(/(?:box|part)\("([^"]+)"\)/g)].map((m) => m[1]!);
    expect(asked.length).toBeGreaterThan(15);
    for (const id of asked) expect(page, id).toContain(`id="${id}"`);
  });

  it("offers the free check, which reads the numbers from the return", () => {
    expect(page).toContain('<a href="/check"');
    expect(page).toContain("Check my file, free");
  });

  it("says the calculator needs JavaScript when it is off, and shows the form only once its code runs", () => {
    expect(page).toContain("<noscript>");
    expect(page).toContain('<form id="calculator" hidden');
  });

  it("makes none of the claims the site must not make", () => {
    expect(page).not.toMatch(/bank-grade|approved by lenders|SBA-compliant|\baccurate\b|guarantee|freemium/i);
    expect(page).not.toMatch(/\bAI\b|chatbot|ChatGPT/);
    expect(page).toContain("Meeting a bar is not an approval.");
  });
});

describe("nothing typed into the calculator is sent or kept", () => {
  const code = ["src/calc/coverage.ts", "src/calc/coveragePage.ts"].map((path) => readFileSync(path, "utf8"));

  it("the page says so", () => {
    expect(page).toContain("Nothing you type here is sent anywhere.");
  });

  it("its code makes no network call, sends no signal and uses no storage", () => {
    for (const text of code) {
      expect(text).not.toMatch(/\bfetch\(|XMLHttpRequest|WebSocket|sendBeacon|EventSource|localStorage|sessionStorage|indexedDB|document\.cookie|location\.(href|assign|replace)|\.submit\(/);
      expect(text).not.toMatch(/from "\.\.\/app\/(signal|held|saved)"/);
    }
  });

  it("the form has nowhere to send to: no action, and the code stops the browser's own send", () => {
    expect(page).not.toMatch(/<form[^>]+action=/);
    expect(code[1]).toContain("event.preventDefault()");
  });

  it("the page loads one script, Lendro's own", () => {
    expect([...page.matchAll(/<script[^>]*>/g)].map((m) => m[0])).toEqual(['<script type="module" src="/src/calc/coveragePage.ts">']);
  });
});
