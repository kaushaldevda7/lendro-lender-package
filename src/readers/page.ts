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
  /** How wide the piece of text is. Used only to measure how large the page was printed. */
  width?: number;
}

export interface PageContent {
  pageNumber: number;
  fields: PageField[];
  texts: PageText[];
}

/** How wide the printed area of an IRS form is at its real size: 7.5 inches. */
const FORM_WIDTH = 540;
/** Where the printed area starts at its real size: half an inch from the left edge. */
const FORM_LEFT = 36;

/**
 * Puts a page back to the form's real size.
 *
 * A return printed with "fit to page" comes out a little smaller or larger than the form, and every distance on it
 * shrinks or grows with it. The rules that find a line measure in points at the real size, so the page is brought
 * back to that size first. The scale comes from how wide the printed text is: on every IRS form it runs the full
 * 7.5 inches.
 *
 * A page close to real size, or with too little on it to measure, is returned as it is.
 */
export function atFormSize(page: PageContent): PageContent {
  const printed = page.texts.filter((t) => t.text.trim() !== "");
  if (printed.length < 100) return page;
  const left = Math.min(...printed.map((t) => t.x));
  const right = Math.max(...printed.map((t) => t.x + (t.width ?? 0)));
  const width = right - left;
  if (width < 250 || width > 1100) return page;
  const scale = FORM_WIDTH / width;
  if (Math.abs(scale - 1) < 0.03) return page;
  const x = (value: number) => (value - left) * scale + FORM_LEFT;
  const y = (value: number) => value * scale;
  return {
    pageNumber: page.pageNumber,
    fields: page.fields.map((f) => ({ ...f, left: x(f.left), right: x(f.right), middleY: y(f.middleY) })),
    texts: page.texts.map((t) => (t.width === undefined ? { ...t, x: x(t.x), y: y(t.y) } : { ...t, x: x(t.x), y: y(t.y), width: t.width * scale })),
  };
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
 * A dot after whole dollars, as in "184,200.", is how many tax programs print an amount.
 * Returns undefined when the text is not an amount.
 */
export function readAmount(raw: string): number | null | undefined {
  const text = raw.trim();
  if (text === "") return null;
  const negative = /^\(.*\)$/.test(text) || text.startsWith("-");
  let digits = text.replace(/^\(|\)$/g, "").replace(/^-/, "").replace(/[$,\s]/g, "");
  // Many tax programs print whole dollars with a dot after them: "184,200." Only for three digits or more, so a
  // numbered point such as "7." in the form's own words is never taken for an amount.
  if (/^\d{3,}\.$/.test(digits)) digits = digits.slice(0, -1);
  if (!/^\d+(\.\d+)?$/.test(digits)) return undefined;
  const value = Number(digits);
  return negative ? -value : value;
}
