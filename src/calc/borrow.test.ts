/**
 * The free "how much can I borrow" calculator (/how-much-can-i-borrow). Its answers are checked against sums worked
 * by hand and against the check itself, its page against thresholds.ts, and its code against the promise the page
 * makes: nothing typed is sent anywhere.
 */

import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import { runCheck } from "../engine/check";
import { THRESHOLDS } from "../engine/thresholds";
import { bankTargetLine, calculate, problems, SAMPLE, sbaMinimumLine, type BorrowForm } from "./borrow";
import { calculate as coverageOf, dollars, times } from "./coverage";

const page = readFileSync("how-much-can-i-borrow.html", "utf8");
// No interest and ten years, so a loan is ten times its yearly payments and every sum can be done by hand.
const form = (over: Partial<BorrowForm>): BorrowForm => ({ cash: "100,000", rate: "0", term: "10", otherMonthly: "", ...over });

describe("the largest loan, against answers worked by hand", () => {
  it("at the bank target: 100,000 / 1.25 = 80,000 a year of payments, which repays $800,000 over 10 years", () => {
    const r = calculate(form({}))!;
    expect(r.paymentsAtBankTarget).toBeCloseTo(80_000, 9);
    expect(r.monthlyRoomAtBankTarget).toBeCloseTo(80_000 / 12, 9);
    expect(r.atBankTarget.amount).toBe(800_000);
    expect(r.atBankTarget.bar).toBe(1.25);
    expect(r.atBankTarget.monthlyPayment).toBeCloseTo(800_000 / 120, 9);
    expect(r.atBankTarget.coverage).toBeCloseTo(1.25, 9);
  });

  it("at the SBA minimum: 100,000 / 1.15 = 86,956 a year, which repays $869,565, rounded down to $860,000", () => {
    const r = calculate(form({}))!;
    expect(r.atSbaMinimum.amount).toBe(860_000);
    expect(r.atSbaMinimum.bar).toBe(1.15);
    // 100,000 / 86,000
    expect(times(r.atSbaMinimum.coverage!)).toBe("1.16x");
  });

  it("other business loans that stay come off first: 80,000 less 12 x 1,000 leaves 68,000 a year, $680,000", () => {
    const r = calculate(form({ otherMonthly: "1,000" }))!;
    expect(r.otherAnnualPayments).toBe(12_000);
    expect(r.monthlyRoomAtBankTarget).toBeCloseTo(68_000 / 12, 9);
    expect(r.atBankTarget.amount).toBe(680_000);
    // 100,000 / 1.15 = 86,956, less 12,000, is 74,956 a year: $749,565, rounded down.
    expect(r.atSbaMinimum.amount).toBe(740_000);
    // With the loan in place: 100,000 / (68,000 + 12,000)
    expect(r.atBankTarget.coverage).toBeCloseTo(1.25, 9);
  });

  it("with interest, the made-up sample company gets the figure the check and the numbers page show", () => {
    const r = calculate(SAMPLE)!;
    expect(r.atBankTarget.amount).toBe(1_280_000);
    // 248,500 / 1.25
    expect(dollars(r.paymentsAtBankTarget)).toBe("$198,800");
    expect(dollars(r.monthlyRoomAtBankTarget)).toBe("$16,567");
    // $1,280,000 at 9.5% over 10 years: 1.28 times the $12,939.76 a month that $1,000,000 costs.
    expect(r.atBankTarget.monthlyPayment).toBeCloseTo(16_562.89, 1);
    // 248,500 / 1.15 = 216,087 a year, 18,007 a month, which repays $1,391,621.
    expect(r.atSbaMinimum.amount).toBe(1_390_000);
  });
});

describe("SBA's two bars", () => {
  const limit = THRESHOLDS.sbaSmallLoanLimit.value;

  it("a small loan is sized to 1.10: 30,000 / 1.10 = 27,272 a year, $272,727, rounded down to $270,000", () => {
    const r = calculate(form({ cash: "30,000" }))!;
    expect(r.atSbaMinimum).toMatchObject({ amount: 270_000, bar: 1.1 });
    expect(r.atBankTarget.amount).toBe(240_000);
  });

  it("the 1.10 bar stops at the small-loan limit: 39,600 / 1.10 would repay $360,000, but 1.15 gives only $340,000, so the answer is the limit", () => {
    const r = calculate(form({ cash: "39,600" }))!;
    expect(r.atSbaMinimum).toMatchObject({ amount: limit, bar: 1.1 });
    // 39,600 / 35,000
    expect(times(r.atSbaMinimum.coverage!)).toBe("1.13x");
  });

  it("above the limit the loan is sized to 1.15: 44,000 / 1.15 = 38,260 a year, $382,608, rounded down to $380,000", () => {
    const r = calculate(form({ cash: "44,000" }))!;
    expect(r.atSbaMinimum).toMatchObject({ amount: 380_000, bar: 1.15 });
  });

  it("the bar shown is always the one the thresholds give for a loan of that size", () => {
    for (const cash of ["30,000", "39,600", "44,000", "100,000"]) {
      const sba = calculate(form({ cash }))!.atSbaMinimum;
      expect(sba.bar, cash).toBe(sba.amount <= limit ? THRESHOLDS.sbaSmallLoanMinimumCoverage.value : THRESHOLDS.sbaStandardMinimumCoverage.value);
      expect(sba.coverage!, cash).toBeGreaterThanOrEqual(sba.bar);
    }
  });
});

describe("the same answer as the check and the coverage calculator", () => {
  const cases: BorrowForm[] = [SAMPLE, form({}), form({ otherMonthly: "1,000" }), form({ cash: "61,300", rate: "11.25", term: "7.5", otherMonthly: "850" })];

  it("the largest loans are the check's own", () => {
    for (const c of cases) {
      const r = calculate(c)!;
      const check = runCheck({
        loan: { amount: 123_456, annualRatePercent: Number(c.rate), termYears: Number(c.term) },
        years: [{ year: 2025, cashAvailable: r.cashAvailable, ownerWages: 0, personalIncomeTax: 0 }],
        livingCosts: 0,
        continuingBusinessDebtAnnualPayments: r.otherAnnualPayments,
        householdDebtAnnualPayments: 0,
      });
      expect({ atSbaMinimum: r.atSbaMinimum.amount, atBankTarget: r.atBankTarget.amount }).toEqual(check.largestLoan);
    }
  });

  it("typing the largest loan into the coverage calculator meets the bar, and $10,000 more does not", () => {
    for (const c of cases) {
      const r = calculate(c)!;
      for (const ceiling of [r.atBankTarget, r.atSbaMinimum]) {
        const at = (amount: number) => coverageOf({ cash: c.cash, amount: String(amount), rate: c.rate, term: c.term, otherMonthly: c.otherMonthly })!;
        expect(at(ceiling.amount).coverage).toBeGreaterThanOrEqual(ceiling.bar);
        expect(at(ceiling.amount).coverage).toBeCloseTo(ceiling.coverage!, 12);
        expect(at(ceiling.amount).newLoanMonthlyPayment).toBeCloseTo(ceiling.monthlyPayment, 9);
        expect(at(ceiling.amount + 10_000).coverage).toBeLessThan(ceiling.bar);
      }
    }
  });

  it("the payment of the largest loan fits in the room shown, with less than one $10,000 step to spare", () => {
    for (const c of cases) {
      const r = calculate(c)!;
      const step = r.atBankTarget.monthlyPayment / (r.atBankTarget.amount / 10_000);
      expect(r.atBankTarget.monthlyPayment).toBeLessThanOrEqual(r.monthlyRoomAtBankTarget + 1e-9);
      expect(r.monthlyRoomAtBankTarget - r.atBankTarget.monthlyPayment).toBeLessThan(step);
    }
  });
});

describe("when the cash supports no new loan", () => {
  it("a loss year is worked out, not refused, and the answer is no loan", () => {
    for (const cash of ["-12,000", "(12,000)", "0"]) {
      const r = calculate(form({ cash }))!;
      expect(r.atBankTarget.amount).toBe(0);
      expect(r.atSbaMinimum.amount).toBe(0);
      expect(r.atBankTarget.monthlyPayment).toBe(0);
      expect(bankTargetLine(r.atBankTarget)).toEqual({ text: "At this rate and term, this cash does not support a new loan at 1.25x.", tone: "bad" });
      expect(sbaMinimumLine(r.atSbaMinimum)).toBe("No new loan");
    }
  });

  it("other loans that already take the cash leave no room: 100,000 / 1.25 = 80,000 a year, and 12 x 7,000 is 84,000", () => {
    const r = calculate(form({ otherMonthly: "7,000" }))!;
    expect(r.monthlyRoomAtBankTarget).toBeLessThan(0);
    expect(r.atBankTarget.amount).toBe(0);
    // 100,000 / 1.10 = 90,909 a year, less 84,000, leaves 6,909 a year: $69,090, rounded down to $60,000.
    expect(r.atSbaMinimum).toMatchObject({ amount: 60_000, bar: 1.1 });
  });

  it("room for less than $10,000 is shown as no loan, not rounded up", () => {
    // 100,000 / 1.25 = 80,000 a year, less 12 x 6,600 = 79,200, leaves 800 a year: $8,000.
    expect(calculate(form({ otherMonthly: "6,600" }))!.atBankTarget.amount).toBe(0);
  });
});

describe("the words under the figure", () => {
  it("say what the figure is, with its payment, and never promise anything", () => {
    const r = calculate(SAMPLE)!;
    expect(bankTargetLine(r.atBankTarget)).toEqual({ text: "Keeps coverage at 1.25x, a common bank target. Payments of $16,563 a month.", tone: "none" });
    expect(sbaMinimumLine(r.atSbaMinimum)).toBe("$1,390,000, at $17,986 a month");
    for (const text of [bankTargetLine(r.atBankTarget).text, sbaMinimumLine(r.atSbaMinimum)]) expect(text).not.toMatch(/approv|qualif|guarantee|you can borrow|will lend/i);
  });
});

describe("a box that is empty or wrong is never counted as zero", () => {
  it("names each box that is missing", () => {
    const empty = { cash: "", rate: "", term: "", otherMonthly: "" };
    expect(problems(empty).map((p) => p.field)).toEqual(["cash", "rate", "term"]);
    expect(calculate(empty)).toBeNull();
  });

  it("refuses words, a rate above 40, a term of nothing or above 40 years, and a negative payment", () => {
    expect(problems(form({ cash: "lots" })).map((p) => p.field)).toEqual(["cash"]);
    expect(problems(form({ rate: "95" })).map((p) => p.field)).toEqual(["rate"]);
    expect(problems(form({ rate: "nine" })).map((p) => p.field)).toEqual(["rate"]);
    expect(problems(form({ term: "0" })).map((p) => p.field)).toEqual(["term"]);
    expect(problems(form({ term: "0.01" })).map((p) => p.field)).toEqual(["term"]);
    expect(problems(form({ term: "41" })).map((p) => p.field)).toEqual(["term"]);
    expect(problems(form({ otherMonthly: "-200" })).map((p) => p.field)).toEqual(["otherMonthly"]);
    expect(problems(form({ otherMonthly: "n/a" })).map((p) => p.field)).toEqual(["otherMonthly"]);
  });

  it("an empty box for other loans means none, as its label says, and amounts are taken the way people type them", () => {
    expect(problems(form({ otherMonthly: "  " }))).toEqual([]);
    expect(calculate(form({ cash: "$100,000", otherMonthly: "" }))!.atBankTarget.amount).toBe(800_000);
  });
});

describe("the calculator's page", () => {
  it("shows the bars held in thresholds.ts, with their source and the date checked", () => {
    for (const name of ["sbaStandardMinimumCoverage", "sbaSmallLoanMinimumCoverage", "commonBankTargetCoverage"] as const) {
      expect(page).toContain(`>${times(THRESHOLDS[name].value)}</span>`);
    }
    expect(page).toContain(`${dollars(THRESHOLDS.sbaSmallLoanLimit.value)} or less. A larger loan is sized to ${times(THRESHOLDS.sbaStandardMinimumCoverage.value)}.`);
    expect(page).toContain("SBA SOP 50 10 8.1, effective 1 October 2026");
    expect(THRESHOLDS.sbaStandardMinimumCoverage.checkedOn).toBe("2026-12-06");
    expect(page).toContain("6 December 2026");
  });

  it("every box has a label, and every part the code writes to is on the page", () => {
    const boxes = [...page.matchAll(/<input id="([^"]+)"/g)].map((m) => m[1]!);
    expect(boxes).toEqual(["cash", "income", "depreciation", "interest", "rate", "term", "otherMonthly"]);
    for (const id of boxes) expect(page, id).toContain(`<label for="${id}">`);
    const code = readFileSync("src/calc/borrowPage.ts", "utf8");
    const asked = [...code.matchAll(/(?:box|part)\("([^"]+)"\)/g)].map((m) => m[1]!);
    expect(asked.length).toBeGreaterThan(15);
    for (const id of asked) expect(page, id).toContain(`id="${id}"`);
  });

  it("offers the free check and the coverage calculator, and the coverage calculator offers this page", () => {
    expect(page).toContain('<a href="/check"');
    expect(page).toContain("Check my file, free");
    expect(page).toContain('<a href="/coverage-calculator">coverage calculator</a>');
    expect(readFileSync("coverage-calculator.html", "utf8")).toContain('<a href="/how-much-can-i-borrow">How much can I borrow</a>');
  });

  it("is linked from the footer of every plain page", () => {
    for (const name of ["index.html", "numbers.html", "proof.html", "coverage-calculator.html", "how-much-can-i-borrow.html"]) {
      expect(readFileSync(name, "utf8"), name).toContain('<a href="/how-much-can-i-borrow" style="color: #46515F">How much can I borrow</a>');
    }
  });

  it("says the calculator needs JavaScript when it is off, and shows the form only once its code runs", () => {
    expect(page).toContain("<noscript>");
    expect(page).toContain('<form id="calculator" hidden');
  });

  it("makes none of the claims the site must not make, and says the figure is a ceiling, not advice", () => {
    expect(page).not.toMatch(/bank-grade|approved by lenders|SBA-compliant|\baccurate\b|guarantee|freemium|pre-?approv|you qualify/i);
    expect(page).not.toMatch(/\bAI\b|chatbot|ChatGPT/);
    expect(page).toContain("This is the most the cash flow supports, not an amount to borrow.");
    expect(page).toContain("Meeting a bar is not an approval.");
    expect(page).toContain("It does not give lending or financial advice");
  });

  it("is kept from search engines while it is a preview", () => {
    expect(page).toContain('<meta name="robots" content="noindex" />');
  });
});

describe("nothing typed into the calculator is sent or kept", () => {
  const code = ["src/calc/borrow.ts", "src/calc/borrowPage.ts"].map((path) => readFileSync(path, "utf8"));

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
    expect([...page.matchAll(/<script[^>]*>/g)].map((m) => m[0])).toEqual(['<script type="module" src="/src/calc/borrowPage.ts">']);
  });

  it("nor does anything either calculator's code brings in with it, however far down", () => {
    // Every file the two page scripts load, followed import by import. Imports of types alone load nothing.
    const reached = new Set<string>();
    const follow = (file: string): void => {
      if (reached.has(file)) return;
      reached.add(file);
      const text = readFileSync(file, "utf8");
      for (const [, names, from] of text.matchAll(/^import\s+(?!type\b)([^;]*?)\s+from\s+"(\.[^"]+)";/gms)) {
        // `import { type A, type B }` loads nothing either.
        if (/^\{[^}]*\}$/s.test(names!) && names!.slice(1, -1).split(",").every((name) => name.trim().startsWith("type "))) continue;
        const target = [".ts", ".tsx"].map((end) => join(dirname(file), from!) + end).find((path) => existsSync(path));
        expect(target, `${file} imports ${from}`).toBeDefined();
        follow(target!);
      }
      expect(text, file).not.toMatch(/^import\s+"|\bimport\(/m);
    };
    for (const start of ["src/calc/borrowPage.ts", "src/calc/coveragePage.ts"]) follow(start);
    // The page scripts, the two calculators, the typed-amount reader and the engine's maths.
    expect(reached.size).toBeGreaterThanOrEqual(9);
    expect([...reached].some((file) => file.endsWith(join("engine", "check.ts")))).toBe(true);
    for (const file of reached) {
      expect(readFileSync(file, "utf8"), file).not.toMatch(/\bfetch\(|XMLHttpRequest|WebSocket|sendBeacon|EventSource|localStorage|sessionStorage|indexedDB|document\.cookie|new Worker\(/);
      expect(file).not.toMatch(/signal|held|saved|openPdf/);
    }
  });
});

describe("heard by a screen reader", () => {
  it.each(["how-much-can-i-borrow.html", "coverage-calculator.html"])("%s says what is missing aloud, and keeps it a list", (name) => {
    const html = readFileSync(name, "utf8");
    expect(html).toMatch(/<div id="problems" hidden role="alert"[^>]*><ul id="problem-list"/);
    expect(html).not.toMatch(/<ul[^>]+role=/);
    expect(html).toMatch(/<section id="result" hidden aria-live="polite" aria-labelledby="result-title"/);
  });
});
