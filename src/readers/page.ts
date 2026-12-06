/**
 * What a reader needs from one PDF page, in plain data: the form fields and the printed text, each with its place
 * on the page. Keeping this plain means the rules that find a form line can be tested without a PDF library.
 *
 * Positions are PDF points, measured from the bottom left of the page.
 */

export interface PageField {
  /** The field's name inside the PDF, such as "f1_17[0]". */
  name: string;
  /** What is typed in the field. Empty when nothing is. */
  value: string;
  left: number;
  right: number;
  /** The middle of the field, top to bottom. */
  middleY: number;
}

export interface PageText {
  text: string;
  x: number;
  y: number;
}

export interface PageContent {
  pageNumber: number;
  fields: PageField[];
  texts: PageText[];
}

/** The printed words on the same row as a field, read left to right. */
export function rowText(page: PageContent, field: PageField, tolerance = 5): string {
  return page.texts
    .filter((t) => Math.abs(t.y - field.middleY) <= tolerance && t.text.trim() !== "")
    .sort((a, b) => a.x - b.x)
    .map((t) => t.text.trim())
    .join(" ");
}

/**
 * Turns what is typed in a money field into a number.
 * Brackets or a leading minus mean a negative amount. An empty field is null, which is not the same as zero.
 * Returns undefined when the text is not an amount.
 */
export function readAmount(raw: string): number | null | undefined {
  const text = raw.trim();
  if (text === "") return null;
  const negative = /^\(.*\)$/.test(text) || text.startsWith("-");
  const digits = text.replace(/^\(|\)$/g, "").replace(/^-/, "").replace(/[$,\s]/g, "");
  if (!/^\d+(\.\d+)?$/.test(digits)) return undefined;
  const value = Number(digits);
  return negative ? -value : value;
}
