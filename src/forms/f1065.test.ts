import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { pagesOf, truthOf } from "../testing/pdf";
import { isF1040File } from "./f1040";
import { isF1120File } from "./f1120";
import { isF1120SK1 } from "./f1120sK1";
import { isF1120SFile } from "./f1120sReturn";
import type { PageContent } from "../readers/page";
import { isF1065Page1, readF1065Page1 } from "./f1065";
import { isF1065K1, readF1065K1 } from "./f1065K1";
import { cashAvailableFromPartnership, isF1065File, readF1065Return } from "./f1065Return";

const returns = "tests/fixtures/returns/";
const blank = "tests/fixtures/irs-blank/";

interface Truth {
  taxYear: number;
  lines: Record<string, number>;
  scheduleL: Record<string, { beginningOfYear: number; endOfYear: number }>;
  totalLiabilities: { beginningOfYear: number; endOfYear: number };
  k1s: Array<{
    file: string;
    profitSharePercent: number;
    ordinaryBusinessIncome: number;
    guaranteedPayments: number;
    distributions: number;
  }>;
}
const truth = truthOf<Truth>(`${returns}harbor-street-bakery-1065-2025.truth.json`);

describe.each(["form-fields", "printed-text"])("Form 1065, %s copy of the made-up sample", (kind) => {
  it("the return matches the truth file and leaves nothing to ask", async () => {
    const pages = await pagesOf(`${returns}harbor-street-bakery-1065-2025-${kind}.pdf`);
    expect(pages.some((p) => p.fields.length > 0)).toBe(kind === "form-fields");
    expect(isF1065File(pages)).toBe(true);

    const found = readF1065Return(pages);
    expect(found.toAsk).toEqual([]);
    expect(found.k1s).toEqual([]);
    const lines = found.page1!.lines;
    expect(found.page1!.taxYear).toBe(truth.taxYear);
    expect(lines.grossReceipts?.amount).toBe(truth.lines["1a"]);
    expect(lines.guaranteedPayments?.amount).toBe(truth.lines["10"]);
    expect(lines.interest?.amount).toBe(truth.lines["15"]);
    // Line 16c, not 16a or 16b, which sit on the same two rows.
    expect(lines.depreciation?.amount).toBe(truth.lines["16c"]);
    expect(lines.depreciation?.amount).toBe(41_500);
    expect(lines.depreciation?.source.printedLine).toBe("16c");
    expect(lines.ordinaryBusinessIncome?.amount).toBe(truth.lines["23"]);
    expect(lines.ordinaryBusinessIncome?.source.pageNumber).toBe(1);

    const balance = found.scheduleL!;
    expect(balance.missing).toEqual([]);
    expect(balance.rows.totalAssets).toEqual(truth.scheduleL["14"]);
    expect(balance.rows.accountsPayable).toEqual(truth.scheduleL["15"]);
    expect(balance.rows.debtDueWithinOneYear).toEqual(truth.scheduleL["16"]);
    expect(balance.rows.otherCurrentLiabilities).toEqual(truth.scheduleL["17"]);
    expect(balance.rows.nonrecourseLoans).toEqual({ beginningOfYear: null, endOfYear: null });
    expect(balance.rows.loansFromPartners).toEqual(truth.scheduleL["19a"]);
    expect(balance.rows.debtDueAfterOneYear).toEqual(truth.scheduleL["19b"]);
    // Hand-worked: 41,200 + 38,500 + 22,400 + 15,000 + 196,600 = 313,700. Partners' capital is not a liability.
    expect(balance.totalLiabilities).toEqual({ beginningOfYear: 341_500, endOfYear: 313_700 });
    expect(balance.totalLiabilities).toEqual(truth.totalLiabilities);

    // Hand-worked: 184,200 + 41,500 + 22,800 = 248,500. The 96,000 of guaranteed payments is the partners' pay.
    expect(cashAvailableFromPartnership(found.page1!)).toBe(248_500);
  });

  it.each(truth.k1s)("the K-1 of $file matches the truth file", async (partner) => {
    const pages = await pagesOf(`${returns}harbor-street-bakery-1065-k1-${partner.file}-2025-${kind}.pdf`);
    expect(pages.some((p) => p.fields.length > 0)).toBe(kind === "form-fields");
    expect(isF1065File(pages)).toBe(true);
    const found = readF1065Return(pages);
    expect(found.toAsk).toEqual([]);
    expect(found.page1).toBeNull();
    expect(found.k1s).toEqual([
      {
        taxYear: truth.taxYear,
        profitSharePercent: partner.profitSharePercent,
        ordinaryBusinessIncome: partner.ordinaryBusinessIncome,
        guaranteedPayments: partner.guaranteedPayments,
        distributions: partner.distributions,
        missing: [],
      },
    ]);
  });

  it("the return and both K-1s dropped together agree with each other", async () => {
    const pages = [];
    for (const name of ["1065", "1065-k1-partner-one", "1065-k1-partner-two"]) {
      pages.push(...(await pagesOf(`${returns}harbor-street-bakery-${name}-2025-${kind}.pdf`)));
    }
    const found = readF1065Return(pages);
    expect(found.toAsk).toEqual([]);
    expect(found.k1s).toHaveLength(2);
    const sum = (pick: (k1: (typeof found.k1s)[number]) => number | null) => found.k1s.reduce((n, k1) => n + pick(k1)!, 0);
    expect(sum((k1) => k1.profitSharePercent)).toBe(100);
    // Hand-worked: 110,520 + 73,680 = 184,200, line 23. 60,000 + 36,000 = 96,000, line 10.
    expect(sum((k1) => k1.ordinaryBusinessIncome)).toBe(found.page1!.lines.ordinaryBusinessIncome!.amount);
    expect(sum((k1) => k1.guaranteedPayments)).toBe(found.page1!.lines.guaranteedPayments!.amount);
    expect(sum((k1) => k1.distributions)).toBe(142_100);
  });
});

describe.each(["2023", "2024", "2025", "2026"])("blank partnership forms for tax year %s", (year) => {
  it.runIf(existsSync(`${blank}${year}/f1065.pdf`))("Form 1065 reads as empty, with every line found", async () => {
    const pages = await pagesOf(`${blank}${year}/f1065.pdf`);
    expect(isF1065File(pages)).toBe(true);
    const found = readF1065Return(pages);
    expect(found.page1!.taxYear).toBe(Number(year));
    expect(found.page1!.missing).toEqual([]);
    expect(Object.values(found.page1!.lines).map((l) => l.amount)).toEqual([null, null, null, null, null]);
    expect(found.scheduleL!.missing).toEqual([]);
    expect(found.scheduleL!.totalLiabilities).toEqual({ beginningOfYear: null, endOfYear: null });
    expect(cashAvailableFromPartnership(found.page1!)).toBeNull();
    expect(found.toAsk).toEqual([
      "page 1: grossReceipts",
      "page 1: guaranteedPayments",
      "page 1: interest",
      "page 1: depreciation",
      "page 1: ordinaryBusinessIncome",
      "balance sheet: totalAssets",
    ]);
  });

  it.runIf(existsSync(`${blank}${year}/f1065sk1.pdf`))("Schedule K-1 (Form 1065) reads as empty, not zero", async () => {
    const pages = await pagesOf(`${blank}${year}/f1065sk1.pdf`);
    expect(isF1065K1(pages[0]!)).toBe(true);
    expect(readF1065K1(pages[0]!)).toEqual({
      taxYear: Number(year),
      profitSharePercent: null,
      ordinaryBusinessIncome: null,
      guaranteedPayments: null,
      distributions: null,
      missing: [],
    });
  });
});

describe("Form 1065, other files", () => {
  it("a partnership file is not taken for another return", async () => {
    for (const name of ["1065", "1065-k1-partner-one"]) {
      const pages = await pagesOf(`${returns}harbor-street-bakery-${name}-2025-form-fields.pdf`);
      expect(isF1120SFile(pages)).toBe(false);
      expect(isF1120File(pages)).toBe(false);
      expect(isF1040File(pages)).toBe(false);
      expect(pages.some(isF1120SK1)).toBe(false);
    }
  });

  it("other returns are not taken for a partnership file", async () => {
    for (const file of [
      `${returns}harbor-street-bakery-1120s-2025-form-fields.pdf`,
      `${returns}harbor-street-bakery-1120s-k1-2025-form-fields.pdf`,
      `${returns}harbor-street-bakery-1120-2025-form-fields.pdf`,
      `${returns}sample-owner-1040-2025-form-fields.pdf`,
      `${returns}sample-owner-schedule-e-2025-form-fields.pdf`,
    ]) {
      expect(isF1065File(await pagesOf(file))).toBe(false);
    }
  });

  it("page 2 of the return is not taken for page 1, and a K-1 is not taken for the return", async () => {
    const pages = await pagesOf(`${blank}2025/f1065.pdf`);
    expect(pages.filter(isF1065Page1)).toHaveLength(1);
    expect(isF1065Page1((await pagesOf(`${blank}2025/f1065sk1.pdf`))[0]!)).toBe(false);
  });
});

/** A copy of a page with some typed values changed: a form field by its place on the page, or a printed piece by its text. */
function withField(page: PageContent, at: { left: number; middleY: number }, value: string): PageContent {
  const hit = (f: PageContent["fields"][number]) => Math.abs(f.left - at.left) < 2 && Math.abs(f.middleY - at.middleY) < 2;
  expect(page.fields.filter(hit)).toHaveLength(1);
  return { ...page, fields: page.fields.map((f) => (hit(f) ? { ...f, value } : f)) };
}
function withText(page: PageContent, from: string, to: string | null, rightOf = 0): PageContent {
  const hit = (t: PageContent["texts"][number]) => t.text.trim() === from && t.x > rightOf;
  expect(page.texts.filter(hit)).toHaveLength(1);
  const texts = page.texts.flatMap((t) => (!hit(t) ? [t] : to === null ? [] : [{ ...t, text: to }]));
  return { ...page, texts };
}

describe("Form 1065, reading traps", () => {
  it("an empty line 16c is empty, and the 16b amount beside it is never read in its place", async () => {
    const fields = (await pagesOf(`${returns}harbor-street-bakery-1065-2025-form-fields.pdf`))[0]!;
    const emptied = readF1065Page1(withField(fields, { left: 504, middleY: 360 }, ""));
    expect(emptied.lines.depreciation?.amount).toBeNull();
    expect(emptied.missing).toEqual([]);

    const printed = (await pagesOf(`${returns}harbor-street-bakery-1065-2025-printed-text.pdf`))[0]!;
    const noAmount = readF1065Page1(withText(printed, "41,500", null));
    expect(noAmount.lines.depreciation?.amount).toBeNull();
    expect(noAmount.missing).toEqual([]);
    // With 16b empty instead, 16c is still read.
    expect(readF1065Page1(withText(printed, "6,400", null)).lines.depreciation?.amount).toBe(41_500);
    // Words where the amount should be: the line is asked for, not guessed.
    const words = readF1065Page1(withText(printed, "41,500", "see statement"));
    expect(words.lines.depreciation).toBeUndefined();
    expect(words.missing).toEqual(["depreciation"]);
  });

  it("a loss in brackets is a negative number, on the return and on the K-1", async () => {
    const page1 = (await pagesOf(`${returns}harbor-street-bakery-1065-2025-printed-text.pdf`))[0]!;
    expect(readF1065Page1(withText(page1, "184,200", "(12,500)")).lines.ordinaryBusinessIncome?.amount).toBe(-12_500);
    const k1 = (await pagesOf(`${returns}harbor-street-bakery-1065-k1-partner-one-2025-printed-text.pdf`))[0]!;
    expect(readF1065K1(withText(k1, "110,520", "(7,500)")).ordinaryBusinessIncome).toBe(-7_500);
    const k1Fields = (await pagesOf(`${returns}harbor-street-bakery-1065-k1-partner-one-2025-form-fields.pdf`))[0]!;
    expect(readF1065K1(withField(k1Fields, { left: 331, middleY: 703 }, "(7,500)")).ordinaryBusinessIncome).toBe(-7_500);
  });

  it("the K-1's share is the end of the year, takes a % sign and decimals, and must be between 0 and 100", async () => {
    const k1 = (await pagesOf(`${returns}harbor-street-bakery-1065-k1-partner-one-2025-form-fields.pdf`))[0]!;
    const ending = { left: 194, middleY: 342 };
    expect(readF1065K1(withField(k1, { left: 79, middleY: 342 }, "50")).profitSharePercent).toBe(60);
    expect(readF1065K1(withField(k1, ending, "33.333%")).profitSharePercent).toBe(33.333);
    const tooMuch = readF1065K1(withField(k1, ending, "160"));
    expect(tooMuch.profitSharePercent).toBeNull();
    expect(tooMuch.missing).toEqual(["profitSharePercent"]);
  });

  it("box 19 counts only code A, and two code A lines are asked about", async () => {
    const k1 = (await pagesOf(`${returns}harbor-street-bakery-1065-k1-partner-one-2025-form-fields.pdf`))[0]!;
    const otherCode = readF1065K1(withField(k1, { left: 446, middleY: 427 }, "C"));
    expect(otherCode.distributions).toBeNull();
    expect(otherCode.missing).toEqual([]);
    const twice = readF1065K1(withField(withField(k1, { left: 446, middleY: 408 }, "A"), { left: 468, middleY: 408 }, "1,000"));
    expect(twice.distributions).toBeNull();
    expect(twice.missing).toEqual(["distributions"]);

    const printed = (await pagesOf(`${returns}harbor-street-bakery-1065-k1-partner-one-2025-printed-text.pdf`))[0]!;
    expect(readF1065K1(withText(printed, "A", "C", 300)).distributions).toBeNull();
    expect(readF1065K1(withText(printed, "85,260", null)).missing).toEqual(["distributions"]);
  });
});
