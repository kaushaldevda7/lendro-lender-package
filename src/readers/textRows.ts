/**
 * Reading a return that has no form fields: every typed value is plain text printed on the page, as after
 * "Print to PDF". The printed form's own words and the typed amounts are then the same kind of thing, so the
 * rules here tell them apart by what they look like and where they sit on the row.
 *
 * The rules are careful in one direction: when it is not clear that a piece of text is a typed amount, the line
 * is reported as empty or unreadable and the owner is asked to type it. A wrong number is never guessed.
 */

import { readAmount, type PageContent, type PageText } from "./page";

/** Printed text that carries no meaning on its own: spaces and dot leaders. */
function isFiller(text: string): boolean {
  return /^[\s.]*$/.test(text);
}

/** A printed line label such as "7", "21" or "1c". A typed amount of one or two digits looks the same. */
export function looksLikeLineLabel(text: string): boolean {
  return /^\d{1,2}[a-z]?$/.test(text.trim());
}

/** Text that can only be a typed amount: it has a comma, a bracket, a minus, a decimal point or three or more digits. */
export function isClearAmount(text: string): boolean {
  const t = text.trim();
  return readAmount(t) !== undefined && t !== "" && !looksLikeLineLabel(t);
}

/** The printed pieces on the same row as a place on the page, left to right, without dot leaders. */
export function rowPieces(page: PageContent, y: number, tolerance = 3.5): PageText[] {
  return page.texts
    .filter((t) => Math.abs(t.y - y) <= tolerance && !isFiller(t.text))
    .sort((a, b) => a.x - b.x);
}

export interface TextRow {
  pieces: PageText[];
  /** The index of the piece where the searched words end. */
  wordsEndAt: number;
  text: string;
}

/** The first row whose words match, with the place in the row where the match ends. */
export function findRow(page: PageContent, words: RegExp): TextRow | undefined {
  const seen = new Set<number>();
  for (const anchor of page.texts) {
    const key = Math.round(anchor.y);
    if (seen.has(key) || isFiller(anchor.text)) continue;
    seen.add(key);
    const pieces = rowPieces(page, anchor.y);
    const text = pieces.map((p) => p.text.trim()).join(" ");
    if (!words.test(text)) continue;
    let soFar = "";
    for (let i = 0; i < pieces.length; i += 1) {
      soFar = soFar === "" ? pieces[i]!.text.trim() : `${soFar} ${pieces[i]!.text.trim()}`;
      if (words.test(soFar)) return { pieces, wordsEndAt: i, text };
    }
  }
  return undefined;
}

/**
 * The amount in a run of pieces that are all either line labels or amounts.
 * One clear amount is the answer. A label followed by a short number is "label, amount". A lone short number is
 * the printed label of an empty line. Anything else is unreadable.
 */
export function amountInRun(run: readonly PageText[]): number | null | undefined {
  const clear = run.filter((p) => isClearAmount(p.text));
  if (clear.length === 1) return readAmount(clear[0]!.text);
  if (clear.length > 1) return undefined;
  if (run.length <= 1) return null;
  if (run.length === 2) return readAmount(run[1]!.text.replace(/[a-z]$/, "x"));
  return undefined;
}

function isLabelOrAmount(piece: PageText): boolean {
  return looksLikeLineLabel(piece.text) || isClearAmount(piece.text);
}

/** The amount at the right-hand end of a row: the pieces after the last printed words. */
export function amountAtEndOfRow(row: TextRow): number | null | undefined {
  let start = row.pieces.length;
  while (start > row.wordsEndAt + 1 && isLabelOrAmount(row.pieces[start - 1]!)) start -= 1;
  return amountInRun(row.pieces.slice(start));
}

/** The amount straight after the searched words, before the next printed words on the row. */
export function amountAfterWords(row: TextRow): number | null | undefined {
  let end = row.wordsEndAt + 1;
  while (end < row.pieces.length && isLabelOrAmount(row.pieces[end]!)) end += 1;
  const run = row.pieces.slice(row.wordsEndAt + 1, end);
  // Straight after the words there is no printed label in between, so a lone short number here is not safe to read.
  const clear = run.filter((p) => isClearAmount(p.text));
  if (clear.length === 1) return readAmount(clear[0]!.text);
  return clear.length > 1 ? undefined : null;
}
