/**
 * Schedule K-1 (Form 1065): one partner's share of a partnership.
 *
 * Like the K-1 of Form 1120-S, the words of a numbered box sit just above its amount, not beside it. Box 19 is a
 * list of code and amount pairs, and cash distributions are the pair with code A. Everything is found by printed
 * words and by place on the page, never by a field's internal name.
 */

import { readAmount, rowText, type PageContent, type PageField, type PageText } from "../readers/page";
import { isClearAmount, rowPieces } from "../readers/textRows";

export type F1065K1Item = "profitSharePercent" | "ordinaryBusinessIncome" | "guaranteedPayments" | "distributions";

export interface F1065K1 {
  taxYear: number | null;
  /** Item J, the partner's share of profit at the end of the year, as a percentage. Null when empty. */
  profitSharePercent: number | null;
  /** Box 1. Null when empty. */
  ordinaryBusinessIncome: number | null;
  /** Box 4c, total guaranteed payments. Null when empty. */
  guaranteedPayments: number | null;
  /** Box 19, code A: cash the partner took out. Null when there is no code A line. */
  distributions: number | null;
  /** Items that could not be found or read, so the user is asked to type them. */
  missing: F1065K1Item[];
}

const BOX_1 = /Ordinary business income \(loss\)/i;
const BOX_4C = /Total guaranteed payments/i;
const BOX_19 = /^Distributions$/i;
const BOX_20 = /^Other information/i;
const ITEM_J = /^Profit$/i;

/** True when the page's printed text says it is a Schedule K-1 of Form 1065. */
export function isF1065K1(page: PageContent): boolean {
  const all = page.texts.map((t) => t.text).join(" ");
  return /Schedule K-1/.test(all) && /\(Form 1065\)/.test(all) && /Information About the Partner\b/i.test(all);
}

function label(page: PageContent, words: RegExp): PageText | undefined {
  return page.texts.find((t) => words.test(t.text.trim()));
}

/** The printed words just above a field: the label of a numbered box. */
function wordsAbove(page: PageContent, field: PageField): string {
  return page.texts
    .filter((t) => t.y - field.middleY > 4 && t.y - field.middleY < 14 && t.x >= field.left - 20 && t.x <= field.right)
    .sort((a, b) => a.x - b.x)
    .map((t) => t.text.trim())
    .join(" ");
}

function isShare(value: number | null | undefined): value is number | null {
  return value !== undefined && (value === null || (value >= 0 && value <= 100));
}

function taxYear(page: PageContent): number | null {
  const year = /For calendar year (20\d\d)/.exec(page.texts.map((t) => t.text).join(" "));
  return year ? Number(year[1]) : null;
}

/** A K-1 saved with form fields. */
function readFields(page: PageContent): Omit<F1065K1, "taxYear"> {
  const missing: F1065K1Item[] = [];

  // Item J: two fields on the "Profit" row, the beginning of the year and then the end.
  let profitSharePercent: number | null = null;
  const profitLabel = label(page, ITEM_J);
  const onRow = profitLabel
    ? page.fields
        .filter((f) => Math.abs(f.middleY - profitLabel.y) <= 5 && f.left > profitLabel.x && f.right < profitLabel.x + 260)
        .sort((a, b) => a.left - b.left)
    : [];
  const share = onRow.length === 2 ? readAmount(onRow[1]!.value.replace(/%/g, "")) : undefined;
  if (isShare(share)) profitSharePercent = share;
  else missing.push("profitSharePercent");

  // Boxes 1 and 4c: the words are just above the field.
  const box = (words: RegExp, name: F1065K1Item): number | null => {
    const fields = page.fields.filter((f) => words.test(wordsAbove(page, f)));
    const amount = fields.length === 1 ? readAmount(fields[0]!.value) : undefined;
    if (amount === undefined) missing.push(name);
    return amount ?? null;
  };
  const ordinaryBusinessIncome = box(BOX_1, "ordinaryBusinessIncome");
  const guaranteedPayments = box(BOX_4C, "guaranteedPayments");

  // Box 19: code and amount pairs between the box 19 heading and the box 20 heading.
  let distributions: number | null = null;
  const box19 = label(page, BOX_19);
  const box20 = label(page, BOX_20);
  if (!box19 || !box20) missing.push("distributions");
  else {
    const inBox = page.fields.filter((f) => f.left >= box19.x - 30 && f.middleY < box19.y && f.middleY > box20.y);
    const codes = inBox.filter((f) => f.value.trim().toUpperCase() === "A");
    const amounts = codes.map((code) =>
      inBox.find((f) => f !== code && Math.abs(f.middleY - code.middleY) < 3 && f.left >= code.right - 1),
    );
    const amount = codes.length === 1 && amounts[0] ? readAmount(amounts[0].value) : undefined;
    if (codes.length === 0) distributions = null;
    else if (amount === undefined || amount === null) missing.push("distributions");
    else distributions = amount;
  }

  return { profitSharePercent, ordinaryBusinessIncome, guaranteedPayments, distributions, missing };
}

/** The same items, for a K-1 with no form fields: the typed values are text printed on the page. */
function readPrinted(page: PageContent): Omit<F1065K1, "taxYear"> {
  const missing: F1065K1Item[] = [];

  // Item J: on the "Profit" row, what is printed between the two % signs is the share at the end of the year.
  let profitSharePercent: number | null = null;
  const profitLabel = label(page, ITEM_J);
  const row = profitLabel ? rowPieces(page, profitLabel.y, 4.5).filter((p) => p.x < profitLabel.x + 260) : [];
  const signs = row.filter((p) => p.text.trim() === "%");
  if (!profitLabel || signs.length !== 2) missing.push("profitSharePercent");
  else {
    const typed = row.filter((p) => p.x > signs[0]!.x && p.x < signs[1]!.x);
    const share = typed.length === 0 ? null : typed.length === 1 ? readAmount(typed[0]!.text.replace(/%/g, "")) : undefined;
    if (isShare(share)) profitSharePercent = share;
    else missing.push("profitSharePercent");
  }

  // Boxes 1 and 4c: a clear amount printed just under the words, inside the box.
  const box = (words: RegExp, name: F1065K1Item): number | null => {
    const heading = label(page, words);
    if (!heading) {
      missing.push(name);
      return null;
    }
    const typed = page.texts.filter(
      (t) => heading.y - t.y > 6 && heading.y - t.y < 18 && t.x >= heading.x - 10 && t.x <= heading.x + 115 && t.text.trim() !== "",
    );
    if (typed.length === 0) return null;
    if (typed.length === 1 && isClearAmount(typed[0]!.text)) return readAmount(typed[0]!.text) ?? null;
    missing.push(name);
    return null;
  };
  const ordinaryBusinessIncome = box(BOX_1, "ordinaryBusinessIncome");
  const guaranteedPayments = box(BOX_4C, "guaranteedPayments");

  // Box 19: an "A" between the two headings, with a clear amount on the same row.
  let distributions: number | null = null;
  const box19 = label(page, BOX_19);
  const box20 = label(page, BOX_20);
  if (!box19 || !box20) missing.push("distributions");
  else {
    const inBox = page.texts.filter((t) => t.x >= box19.x - 30 && t.y < box19.y - 4 && t.y > box20.y + 4 && t.text.trim() !== "");
    const codes = inBox.filter((t) => t.text.trim().toUpperCase() === "A");
    if (codes.length > 1) missing.push("distributions");
    else if (codes.length === 1) {
      const amounts = inBox.filter((t) => t !== codes[0] && Math.abs(t.y - codes[0]!.y) < 3 && t.x > codes[0]!.x);
      if (amounts.length === 1 && isClearAmount(amounts[0]!.text)) distributions = readAmount(amounts[0]!.text) ?? null;
      else missing.push("distributions");
    }
  }

  return { profitSharePercent, ordinaryBusinessIncome, guaranteedPayments, distributions, missing };
}

export function readF1065K1(page: PageContent): F1065K1 {
  return { taxYear: taxYear(page), ...(page.fields.length === 0 ? readPrinted(page) : readFields(page)) };
}
