/**
 * The free global cash flow calculator (/global-cash-flow-calculator). Its answers are checked against sums worked by
 * hand, against the check itself and the page "How the numbers are worked out", its page against thresholds.ts, and
 * its code against the promise the page makes: nothing typed is sent anywhere.
 */

import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import { runCheck } from "../engine/check";
import { harborStreetBakery as sample } from "../engine/testdata/harborStreetBakery";
import { THRESHOLDS } from "../engine/thresholds";
import { calculate as coverageOf, dollars, times } from "./coverage";
import { calculate, problems, SAMPLE, statusLine, type GlobalForm } from "./global";

const page = readFileSync("global-cash-flow-calculator.html", "utf8");
// No interest and ten years, so a $300,000 loan costs $30,000 a year and every sum can be done by hand.
const form = (over: Partial<GlobalForm>): GlobalForm => ({
  cash: "100,000",
  wages: "50,000",
  tax: "20,000",
  living: "40,000",
  amount: "300,000",
  rate: "0",
  term: "10",
  otherMonthly: "",
  householdMonthly: "1,000",
  secondCash: "",
  secondMonthly: "",
  ...over,
});

describe("global coverage, against answers worked by hand", () => {
  it("100,000 + 50,000 - 20,000 - 40,000 = 90,000 of cash; 30,000 + 12 x 1,000 = 42,000 of payments; 2.14x", () => {
    const r = calculate(form({}))!;
    expect(r.globalCash).toBe(90_000);
    expect(r.newLoanAnnualPayments).toBeCloseTo(30_000, 9);
    expect(r.newLoanMonthlyPayment).toBeCloseTo(2_500, 9);
    expect(r.householdAnnualPayments).toBe(12_000);
    expect(r.allAnnualPayments).toBeCloseTo(42_000, 9);
    expect(r.coverage).toBeCloseTo(90_000 / 42_000, 9);
    expect(times(r.coverage)).toBe("2.14x");
    expect(r.meetsMinimum).toBe(true);
  });

  it("shows the business on its own beside it: 100,000 / 30,000 = 3.33x", () => {
    expect(times(calculate(form({}))!.businessCoverage)).toBe("3.33x");
  });

  it("other business loans that stay are added to the payments: 42,000 + 12 x 500 = 48,000, so 1.88x", () => {
    const r = calculate(form({ otherMonthly: "500" }))!;
    expect(r.otherAnnualPayments).toBe(6_000);
    expect(r.allAnnualPayments).toBeCloseTo(48_000, 9);
    expect(r.coverage).toBeCloseTo(1.875, 9);
    // 100,000 / 36,000
    expect(times(r.businessCoverage)).toBe("2.78x");
  });

  it("another business adds its cash and its payments: 110,000 / (42,000 + 12,000) = 2.04x", () => {
    const r = calculate(form({ secondCash: "20,000", secondMonthly: "1,000" }))!;
    expect(r.secondBusinessCash).toBe(20_000);
    expect(r.globalCash).toBe(110_000);
    expect(r.secondBusinessAnnualPayments).toBe(12_000);
    expect(r.coverage).toBeCloseTo(110_000 / 54_000, 9);
    // The business on its own is not changed by it.
    expect(times(r.businessCoverage)).toBe("3.33x");
  });

  it("another business that loses money takes cash away: 90,000 - 15,000 = 75,000, so 75,000 / 42,000 = 1.79x", () => {
    for (const secondCash of ["-15,000", "(15,000)"]) {
      const r = calculate(form({ secondCash }))!;
      expect(r.globalCash).toBe(75_000);
      expect(r.secondBusinessAnnualPayments).toBe(0);
      expect(times(r.coverage)).toBe("1.79x");
    }
  });

  it("with no household loans and no wages, only tax and living costs come off: 40,000 / 30,000 = 1.33x", () => {
    const r = calculate(form({ wages: "0", householdMonthly: "" }))!;
    expect(r.globalCash).toBe(40_000);
    expect(r.coverage).toBeCloseTo(40_000 / 30_000, 9);
  });
});

describe("the made-up sample company", () => {
  const r = calculate(SAMPLE)!;

  it("uses the sample company's own figures", () => {
    const year = sample.years[2025];
    expect(r.cashAvailable).toBe(year.cashAvailable);
    expect(r.ownerWages).toBe(year.officerCompensation);
    expect(r.personalIncomeTax).toBe(year.personalIncomeTax);
    expect(r.livingCosts).toBe(sample.livingCosts);
    // The mortgage and the car loan: 2,400 + 800 a month.
    expect(r.householdAnnualPayments).toBe(12 * sample.existingLoans.filter((loan) => loan.household).reduce((sum, loan) => sum + loan.monthlyPayment, 0));
  });

  it("gets 1.40x, the figure of the approved design: 272,000 / 193,677", () => {
    expect(r.globalCash).toBe(272_000);
    expect(dollars(r.allAnnualPayments)).toBe("$193,677");
    expect(times(r.coverage)).toBe("1.40x");
    expect(times(r.businessCoverage)).toBe("1.60x");
  });

  it("shows the sum the numbers page shows", () => {
    const numbers = readFileSync("numbers.html", "utf8");
    expect(numbers).toContain(`${dollars(r.globalCash)} &divide; ${dollars(r.allAnnualPayments)} = <b>${times(r.coverage)}</b>`);
    expect(numbers).toContain(`Business payments ${dollars(r.newLoanAnnualPayments)} + household payments ${dollars(r.householdAnnualPayments)}`);
  });
});

describe("the same answer as the check and the coverage calculator", () => {
  const cases: GlobalForm[] = [
    SAMPLE,
    form({}),
    form({ otherMonthly: "500", secondCash: "20,000", secondMonthly: "1,000" }),
    form({ cash: "61,300", wages: "42,750", tax: "9,180", living: "31,400", amount: "215,000", rate: "11.25", term: "7.5", otherMonthly: "850", householdMonthly: "1,925", secondCash: "-4,200", secondMonthly: "310" }),
  ];
  const number = (text: string) => Number(text.replace(/,/g, "") || "0");

  it("the figure is the check's own, and the two halves shown divide to it", () => {
    for (const c of cases) {
      const r = calculate(c)!;
      const check = runCheck({
        loan: { amount: number(c.amount), annualRatePercent: number(c.rate), termYears: number(c.term) },
        years: [{ year: 2025, cashAvailable: number(c.cash), ownerWages: number(c.wages), personalIncomeTax: number(c.tax) }],
        livingCosts: number(c.living),
        continuingBusinessDebtAnnualPayments: number(c.otherMonthly) * 12,
        householdDebtAnnualPayments: number(c.householdMonthly) * 12,
        ...(c.secondCash === "" ? {} : { otherBusiness: { cashAvailable: number(c.secondCash), debtAnnualPayments: number(c.secondMonthly) * 12 } }),
      });
      expect(r.coverage).toBe(check.years[0]!.globalCoverage);
      expect(r.meetsMinimum).toBe(check.years[0]!.globalMeetsSbaMinimum);
      expect(r.globalCash / r.allAnnualPayments).toBeCloseTo(r.coverage, 12);
      // Each row of the sum adds up to the totals shown.
      expect(r.cashAvailable + r.ownerWages - r.personalIncomeTax - r.livingCosts + (r.secondBusinessCash ?? 0)).toBeCloseTo(r.globalCash, 9);
      expect(r.newLoanAnnualPayments + r.otherAnnualPayments + r.householdAnnualPayments + r.secondBusinessAnnualPayments).toBeCloseTo(r.allAnnualPayments, 9);
    }
  });

  it("the business on its own is what the coverage calculator shows for the same boxes", () => {
    for (const c of cases) {
      const business = coverageOf({ cash: c.cash, amount: c.amount, rate: c.rate, term: c.term, otherMonthly: c.otherMonthly })!;
      const r = calculate(c)!;
      expect(r.businessCoverage).toBe(business.coverage);
      expect(r.newLoanMonthlyPayment).toBe(business.newLoanMonthlyPayment);
    }
  });
});

describe("where the figure stands", () => {
  it("exactly 1.00x meets the SBA minimum: 60,000 - 10,000 - 8,000 = 42,000, against 42,000 of payments", () => {
    const r = calculate(form({ cash: "60,000", wages: "0", tax: "10,000", living: "8,000" }))!;
    expect(r.coverage).toBeCloseTo(1, 12);
    expect(r.minimum).toBe(THRESHOLDS.sbaGlobalMinimumCoverage.value);
    expect(statusLine({ ...r, coverage: 1, meetsMinimum: true })).toEqual({ text: "At or above 1.00x, the SBA minimum with the owners included.", tone: "good" });
  });

  it("$1,000 more of living costs falls short: 41,000 / 42,000 = 0.98x", () => {
    const r = calculate(form({ cash: "60,000", wages: "0", tax: "10,000", living: "9,000" }))!;
    expect(times(r.coverage)).toBe("0.98x");
    expect(r.meetsMinimum).toBe(false);
    expect(statusLine(r)).toEqual({ text: "Below 1.00x. With the household included, the cash does not cover these payments.", tone: "bad" });
  });

  it("a business can cover its own loan and still fall short with the household: 40,000 / 30,000 alone, 20,000 / 42,000 together", () => {
    const r = calculate(form({ cash: "40,000", wages: "20,000", tax: "5,000", living: "35,000" }))!;
    expect(times(r.businessCoverage)).toBe("1.33x");
    expect(times(r.coverage)).toBe("0.48x");
    expect(r.meetsMinimum).toBe(false);
  });

  it("a loss year is worked out, not refused, and the line says no cash is left", () => {
    for (const cash of ["-12,000", "(12,000)"]) {
      // -12,000 + 50,000 - 20,000 - 40,000
      const r = calculate(form({ cash }))!;
      expect(r.globalCash).toBe(-22_000);
      expect(r.coverage).toBeLessThan(0);
      expect(statusLine(r)).toEqual({ text: "After tax and living costs, no cash is left for these payments.", tone: "bad" });
    }
  });

  it("the words never promise anything", () => {
    for (const c of [SAMPLE, form({}), form({ living: "200,000" })]) {
      expect(statusLine(calculate(c)!).text).not.toMatch(/approv|qualif|guarantee|you can borrow|will lend/i);
    }
  });
});

describe("a box that is empty or wrong is never counted as zero", () => {
  const blank: GlobalForm = { cash: "", wages: "", tax: "", living: "", amount: "", rate: "", term: "", otherMonthly: "", householdMonthly: "", secondCash: "", secondMonthly: "" };

  it("names each box that is missing, the household's too", () => {
    expect(problems(blank).map((p) => p.field)).toEqual(["cash", "wages", "tax", "living", "amount", "rate", "term"]);
    expect(calculate(blank)).toBeNull();
  });

  it("wages, tax and living costs must be typed, and 0 is an answer", () => {
    for (const field of ["wages", "tax", "living"] as const) {
      expect(problems(form({ [field]: "" })).map((p) => p.field)).toEqual([field]);
      expect(problems(form({ [field]: "-5" })).map((p) => p.field)).toEqual([field]);
      expect(problems(form({ [field]: "some" })).map((p) => p.field)).toEqual([field]);
      expect(problems(form({ [field]: "0" }))).toEqual([]);
    }
  });

  it("refuses a loan of nothing, a rate above 40, a term of nothing or above 40 years, and negative payments", () => {
    expect(problems(form({ amount: "0" })).map((p) => p.field)).toEqual(["amount"]);
    expect(problems(form({ rate: "95" })).map((p) => p.field)).toEqual(["rate"]);
    expect(problems(form({ term: "0.01" })).map((p) => p.field)).toEqual(["term"]);
    expect(problems(form({ term: "41" })).map((p) => p.field)).toEqual(["term"]);
    expect(problems(form({ otherMonthly: "-200" })).map((p) => p.field)).toEqual(["otherMonthly"]);
    expect(problems(form({ householdMonthly: "n/a" })).map((p) => p.field)).toEqual(["householdMonthly"]);
  });

  it("the boxes that say they may be left empty mean none when empty", () => {
    const r = calculate(form({ otherMonthly: " ", householdMonthly: "", secondCash: "", secondMonthly: "" }))!;
    expect(r.otherAnnualPayments).toBe(0);
    expect(r.householdAnnualPayments).toBe(0);
    expect(r.secondBusinessCash).toBeNull();
    expect(r.allAnnualPayments).toBeCloseTo(30_000, 9);
  });

  it("another business's payments are not counted without its cash: the box is named instead", () => {
    const found = problems(form({ secondMonthly: "1,000" }));
    expect(found).toEqual([{ field: "secondCash", text: "Another business: enter its cash for a year, or clear its loan payments." }]);
    expect(calculate(form({ secondMonthly: "1,000" }))).toBeNull();
  });

  it("another business's boxes refuse words and a negative payment, and its cash of 0 is an answer", () => {
    expect(problems(form({ secondCash: "a little" })).map((p) => p.field)).toEqual(["secondCash"]);
    expect(problems(form({ secondCash: "5,000", secondMonthly: "-1" })).map((p) => p.field)).toEqual(["secondMonthly"]);
    const r = calculate(form({ secondCash: "0", secondMonthly: "1,000" }))!;
    expect(r.secondBusinessCash).toBe(0);
    // 90,000 / (42,000 + 12,000)
    expect(r.coverage).toBeCloseTo(90_000 / 54_000, 9);
  });

  it("amounts are taken the way people type them", () => {
    expect(calculate(form({ cash: "$100,000", amount: "300000" }))!.coverage).toBeCloseTo(90_000 / 42_000, 9);
  });
});

describe("the calculator's page", () => {
  const code = readFileSync("src/calc/globalPage.ts", "utf8");

  it("shows the bar held in thresholds.ts, with its source and the date checked", () => {
    const bar = THRESHOLDS.sbaGlobalMinimumCoverage;
    expect(page).toContain(`>${times(bar.value)}</span>`);
    expect(page).toContain("SBA SOP 50 10 8.1, effective 1 October 2026");
    expect(bar.source).toContain("SBA SOP 50 10 8.1, effective 1 October 2026");
    expect(bar.checkedOn).toBe("2026-12-06");
    expect(page).toContain("6 December 2026");
  });

  it("every box has a label and a hint, and every part the code writes to is on the page", () => {
    const boxes = [...page.matchAll(/<input id="([^"]+)"/g)].map((m) => m[1]!);
    expect(boxes).toEqual(["cash", "income", "depreciation", "interest", "otherMonthly", "amount", "rate", "term", "wages", "tax", "living", "householdMonthly", "secondCash", "secondMonthly"]);
    for (const id of boxes) {
      expect(page, id).toContain(`<label for="${id}">`);
      expect(page, id).toContain(`<span class="hint" id="${id}-hint">`);
      expect(page, id).toContain(`aria-describedby="${id}-hint"`);
    }
    const asked = [...code.matchAll(/(?:box|part)\("([^"]+)"\)/g)].map((m) => m[1]!);
    expect(asked.length).toBeGreaterThan(15);
    for (const id of asked) expect(page, id).toContain(`id="${id}"`);
    // The rows that are shown only when they hold something.
    for (const [, id] of code.matchAll(/row\("([^"]+)"/g)) {
      expect(page, id).toContain(`id="${id}-row"`);
      expect(page, id).toContain(`id="${id}"`);
    }
  });

  it("every box the sums read is read from the page, and the sample fills each one", () => {
    const fields = Object.keys(SAMPLE);
    for (const field of fields) {
      expect(code, field).toContain(`"${field}"`);
      expect(page, field).toContain(`<input id="${field}" name="${field}"`);
    }
    expect(fields).toHaveLength(11);
  });

  it("groups the boxes under the business, the new loan and the household", () => {
    expect([...page.matchAll(/<legend[^>]*>([^<]+)<\/legend>/g)].map((m) => m[1])).toEqual(["The business", "The new loan", "The owner's household"]);
  });

  it("opens the other business's boxes before sending the keyboard to one of them", () => {
    expect(page).toContain('<details id="second"');
    expect(code).toMatch(/part\("second"\) as HTMLDetailsElement\)\.open = true;\s+box\(first\.field\)\.focus\(\)/);
  });

  it("offers the free check and the other two calculators, and they offer this page", () => {
    expect(page).toContain('<a href="/check"');
    expect(page).toContain("Check my file, free");
    expect(page).toContain('<a href="/coverage-calculator">coverage calculator</a>');
    expect(page).toContain('<a href="/how-much-can-i-borrow">How much can I borrow</a>');
    for (const name of ["coverage-calculator.html", "how-much-can-i-borrow.html", "numbers.html"]) {
      expect(readFileSync(name, "utf8"), name).toContain('<a href="/global-cash-flow-calculator">global cash flow calculator</a>');
    }
  });

  it("is linked from the footer of every plain page", () => {
    for (const name of ["index.html", "numbers.html", "proof.html", "coverage-calculator.html", "how-much-can-i-borrow.html", "global-cash-flow-calculator.html"]) {
      expect(readFileSync(name, "utf8"), name).toContain('<a href="/global-cash-flow-calculator" style="color: #46515F">Global cash flow calculator</a>');
    }
  });

  it("is built with the other pages", () => {
    expect(readFileSync("vite.config.ts", "utf8")).toContain('"global-cash-flow-calculator": "global-cash-flow-calculator.html"');
  });

  it("says the calculator needs JavaScript when it is off, and shows the form only once its code runs", () => {
    expect(page).toContain("<noscript>");
    expect(page).toContain('<form id="calculator" hidden');
  });

  it("makes none of the claims the site must not make, and says what the figure is not", () => {
    // "Guaranteed payments to partners" is the name of a line on Form 1065, not a promise.
    const words = page.replace('"Guaranteed payments to partners"', "");
    expect(words).not.toMatch(/bank-grade|approved by lenders|SBA-compliant|\baccurate\b|guarantee|freemium|pre-?approv|you qualify/i);
    expect(page).not.toMatch(/\bAI\b|chatbot|ChatGPT/);
    expect(page).toContain("Meeting a bar is not an approval.");
    expect(page).toContain("It does not give lending or financial advice");
  });

  it("is kept from search engines while it is a preview", () => {
    expect(page).toContain('<meta name="robots" content="noindex" />');
  });

  it("is heard by a screen reader: what is missing is said aloud as a list, and the result is announced", () => {
    expect(page).toMatch(/<div id="problems" hidden role="alert"[^>]*><ul id="problem-list"/);
    expect(page).not.toMatch(/<ul[^>]+role=/);
    expect(page).toMatch(/<section id="result" hidden aria-live="polite" aria-labelledby="result-title"/);
  });
});

describe("nothing typed into the calculator is sent or kept", () => {
  const code = ["src/calc/global.ts", "src/calc/globalPage.ts"].map((path) => readFileSync(path, "utf8"));
  const FORBIDDEN = /\bfetch\(|XMLHttpRequest|WebSocket|sendBeacon|EventSource|localStorage|sessionStorage|indexedDB|document\.cookie|new Worker\(/;

  it("the page says so", () => {
    expect(page).toContain("Nothing you type here is sent anywhere.");
  });

  it("its code makes no network call, sends no signal and uses no storage", () => {
    for (const text of code) {
      expect(text).not.toMatch(FORBIDDEN);
      expect(text).not.toMatch(/location\.(href|assign|replace)|\.submit\(/);
      expect(text).not.toMatch(/from "\.\.\/app\/(signal|held|saved)"/);
    }
  });

  it("the form has nowhere to send to: no action, and the code stops the browser's own send", () => {
    expect(page).not.toMatch(/<form[^>]+action=/);
    expect(code[1]).toContain("event.preventDefault()");
  });

  it("the page loads one script, Lendro's own", () => {
    expect([...page.matchAll(/<script[^>]*>/g)].map((m) => m[0])).toEqual(['<script type="module" src="/src/calc/globalPage.ts">']);
  });

  it("nor does anything its code brings in with it, however far down", () => {
    // Every file the page script loads, followed import by import. Imports of types alone load nothing.
    const reached = new Set<string>();
    const follow = (file: string): void => {
      if (reached.has(file)) return;
      reached.add(file);
      const text = readFileSync(file, "utf8");
      for (const [, names, from] of text.matchAll(/^import\s+(?!type\b)([^;]*?)\s+from\s+"(\.[^"]+)";/gms)) {
        if (/^\{[^}]*\}$/s.test(names!) && names!.slice(1, -1).split(",").every((name) => name.trim().startsWith("type "))) continue;
        const target = [".ts", ".tsx"].map((end) => join(dirname(file), from!) + end).find((path) => existsSync(path));
        expect(target, `${file} imports ${from}`).toBeDefined();
        follow(target!);
      }
      expect(text, file).not.toMatch(/^import\s+"|\bimport\(/m);
    };
    follow("src/calc/globalPage.ts");
    expect(reached.size).toBeGreaterThanOrEqual(8);
    expect([...reached].some((file) => file.endsWith(join("engine", "check.ts")))).toBe(true);
    expect([...reached].some((file) => file.endsWith(join("calc", "global.ts")))).toBe(true);
    for (const file of reached) {
      expect(readFileSync(file, "utf8"), file).not.toMatch(FORBIDDEN);
      expect(file).not.toMatch(/signal|held|saved|openPdf/);
    }
  });
});
