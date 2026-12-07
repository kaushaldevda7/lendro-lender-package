/**
 * Schedule K-1 (Form 1120-S): finds the owner's share of the business when the K-1 is saved with form fields.
 *
 * The K-1 is laid out differently from the return. In the numbered boxes, the words sit just above the amount,
 * not beside it. Box 16 is a list of code and amount pairs, and distributions are the pair with code D.
 * Everything is still found by printed words and by place on the page, never by a field's internal name.
 */

import { readAmount, rowText, type PageContent, type PageField } from "../readers/page";
import { isClearAmount, rowPieces } from "../readers/textRows";

export interface F1120SK1 {
  taxYear: number | null;
  /** Box G, the owner's share of the business for the year, as a percentage. Null when empty. */
  allocationPercent: number | null;
  /** Box 1. Null when empty. */
  ordinaryBusinessIncome: number | null;
  /** Box 16, code D. Null when there is no code D line. */
  distributions: number | null;
  /** Items that could not be found or read, so the user is asked to type them. */
  missing: Array<"allocationPercent" | "ordinaryBusinessIncome" | "distributions">;
}

/** True when the page's printed text says it is a Schedule K-1 of Form 1120-S. */
export function isF1120SK1(page: PageContent): boolean {
  const all = page.texts.map((t) => t.text).join(" ");
  return /Schedule K-1/.test(all) && /\(Form 1120-S\)/.test(all) && /Information About the Shareholder/i.test(all);
}

/** The printed words just above a field: the label of a numbered box. */
function wordsAbove(page: PageContent, field: PageField): string {
  return page.texts
    .filter((t) => t.y - field.middleY > 4 && t.y - field.middleY < 14 && t.x >= field.left - 20 && t.x <= field.right)
    .sort((a, b) => a.x - b.x)
    .map((t) => t.text.trim())
    .join(" ");
}

function found(text: RegExp, page: PageContent) {
  return page.texts.find((t) => text.test(t.text));
}

/** The same items, for a K-1 with no form fields: the typed values are text printed on the page. */
function readPrintedK1(page: PageContent): F1120SK1 {
  const missing: F1120SK1["missing"] = [];
  const all = page.texts.map((t) => t.text).join(" ");
  const year = /For calendar year (20\d\d)/.exec(all);

  // Box G: the number printed between the words and the % sign on the same row.
  let allocationPercent: number | null = null;
  const shareLabel = found(/Current year allocation percentage/i, page);
  if (!shareLabel) missing.push("allocationPercent");
  else {
    const row = rowPieces(page, shareLabel.y, 4.5);
    const percentSign = row.find((p) => p.text.trim() === "%");
    const typed = row.filter((p) => p.x > shareLabel.x && p !== percentSign && (!percentSign || p.x < percentSign.x));
    const share = typed.length === 1 ? readAmount(typed[0]!.text.replace(/%/g, "")) : typed.length === 0 ? null : undefined;
    if (share === undefined || (share !== null && (share < 0 || share > 100))) missing.push("allocationPercent");
    else allocationPercent = share;
  }

  // Box 1: a clear amount printed just under the words, inside the box.
  let ordinaryBusinessIncome: number | null = null;
  const incomeLabel = found(/Ordinary business income \(loss\)/i, page);
  if (!incomeLabel) missing.push("ordinaryBusinessIncome");
  else {
    const under = page.texts.filter(
      (t) =>
        incomeLabel.y - t.y > 6 && incomeLabel.y - t.y < 18 && t.x >= incomeLabel.x - 10 && t.x <= incomeLabel.x + 115,
    );
    const typed = under.filter((t) => t.text.trim() !== "");
    if (typed.length === 0) ordinaryBusinessIncome = null;
    else if (typed.length === 1 && isClearAmount(typed[0]!.text)) ordinaryBusinessIncome = readAmount(typed[0]!.text) ?? null;
    else missing.push("ordinaryBusinessIncome");
  }

  // Box 16: a "D" between the two headings, with a clear amount on the same row.
  let distributions: number | null = null;
  const box16 = found(/Items affecting shareholder basis/i, page);
  const box17 = found(/^Other information/i, page);
  if (!box16 || !box17) missing.push("distributions");
  else {
    const inBox = page.texts.filter((t) => t.x >= box16.x - 30 && t.y < box16.y - 4 && t.y > box17.y + 4 && t.text.trim() !== "");
    const codes = inBox.filter((t) => t.text.trim().toUpperCase() === "D");
    if (codes.length > 1) missing.push("distributions");
    else if (codes.length === 1) {
      const amounts = inBox.filter((t) => t !== codes[0] && Math.abs(t.y - codes[0]!.y) < 3 && t.x > codes[0]!.x);
      if (amounts.length === 1 && isClearAmount(amounts[0]!.text)) distributions = readAmount(amounts[0]!.text) ?? null;
      else missing.push("distributions");
    }
  }

  return { taxYear: year ? Number(year[1]) : null, allocationPercent, ordinaryBusinessIncome, distributions, missing };
}

export function readF1120SK1(page: PageContent): F1120SK1 {
  if (page.fields.length === 0) return readPrintedK1(page);
  const missing: F1120SK1["missing"] = [];
  const all = page.texts.map((t) => t.text).join(" ");
  const year = /For calendar year (20\d\d)/.exec(all);

  // Box G: the words are on the same row as the field.
  let allocationPercent: number | null = null;
  const shareField = page.fields.find((f) => /Current year allocation percentage/i.test(rowText(page, f)));
  const share = shareField ? readAmount(shareField.value.replace(/%/g, "")) : undefined;
  if (share === undefined || (share !== null && (share < 0 || share > 100))) missing.push("allocationPercent");
  else allocationPercent = share;

  // Box 1: the words are just above the field.
  let ordinaryBusinessIncome: number | null = null;
  const incomeField = page.fields.find((f) => /Ordinary business income \(loss\)/i.test(wordsAbove(page, f)));
  const income = incomeField ? readAmount(incomeField.value) : undefined;
  if (income === undefined) missing.push("ordinaryBusinessIncome");
  else ordinaryBusinessIncome = income;

  // Box 16: code and amount pairs between the box 16 heading and the box 17 heading.
  let distributions: number | null = null;
  const box16 = found(/Items affecting shareholder basis/i, page);
  const box17 = found(/^Other information/i, page);
  if (!box16 || !box17) {
    missing.push("distributions");
  } else {
    const inBox = page.fields.filter((f) => f.left >= box16.x - 30 && f.middleY < box16.y && f.middleY > box17.y);
    const codes = inBox.filter((f) => f.value.trim().toUpperCase() === "D");
    const amounts = codes.map((code) =>
      inBox.find((f) => f !== code && Math.abs(f.middleY - code.middleY) < 3 && f.left >= code.right - 1),
    );
    if (codes.length > 1 || amounts.some((f) => !f)) {
      missing.push("distributions");
    } else if (amounts[0]) {
      const amount = readAmount(amounts[0].value);
      if (amount === undefined || amount === null) missing.push("distributions");
      else distributions = amount;
    }
  }

  return { taxYear: year ? Number(year[1]) : null, allocationPercent, ordinaryBusinessIncome, distributions, missing };
}
