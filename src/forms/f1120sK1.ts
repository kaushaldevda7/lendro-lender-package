/**
 * Schedule K-1 (Form 1120-S): finds the owner's share of the business when the K-1 is saved with form fields.
 *
 * The K-1 is laid out differently from the return. In the numbered boxes, the words sit just above the amount,
 * not beside it. Box 16 is a list of code and amount pairs, and distributions are the pair with code D.
 * Everything is still found by printed words and by place on the page, never by a field's internal name.
 */

import { readAmount, rowText, type PageContent, type PageField } from "../readers/page";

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

export function readF1120SK1(page: PageContent): F1120SK1 {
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
