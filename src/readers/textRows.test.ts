import { describe, expect, it } from "vitest";
import type { PageContent } from "./page";
import { amountAfterWords, amountAtEndOfRow, findRow, isClearAmount, looksLikeLineLabel } from "./textRows";

/** A one-row page: pieces are placed left to right in the order given. */
function page(...pieces: string[]): PageContent {
  return { pageNumber: 1, fields: [], texts: pieces.map((text, i) => ({ text, x: 50 + i * 60, y: 400 })) };
}

describe("telling a typed amount from the form's own print", () => {
  it("knows a clear amount from a line label", () => {
    expect(isClearAmount("96,000")).toBe(true);
    expect(isClearAmount("(4,250)")).toBe(true);
    expect(isClearAmount("850")).toBe(true);
    expect(isClearAmount("85")).toBe(false);
    expect(isClearAmount("1c")).toBe(false);
    expect(looksLikeLineLabel("21")).toBe(true);
    expect(looksLikeLineLabel("123")).toBe(false);
  });

  it("an empty line is empty: its printed line number is never read as an amount", () => {
    const row = findRow(page("7", "Compensation of officers", ". . .", "7"), /Compensation of officers/)!;
    expect(amountAtEndOfRow(row)).toBeNull();
  });

  it("reads the amount after the repeated line number", () => {
    const row = findRow(page("7", "Compensation of officers", "7", "96,000"), /Compensation of officers/)!;
    expect(amountAtEndOfRow(row)).toBe(96_000);
  });

  it("reads a small amount when the line number is printed before it", () => {
    const row = findRow(page("13", "Interest (see instructions)", "13", "85"), /Interest/)!;
    expect(amountAtEndOfRow(row)).toBe(85);
  });

  it("reads a loss in brackets as negative", () => {
    const row = findRow(page("22", "Ordinary business income (loss).", "Subtract line 21 from line 6", "22", "(18,400)"), /Ordinary business income/)!;
    expect(amountAtEndOfRow(row)).toBe(-18_400);
  });

  it("two amounts at the end of a row are unreadable, not guessed", () => {
    const row = findRow(page("7", "Compensation of officers", "7", "96,000", "12,000"), /Compensation of officers/)!;
    expect(amountAtEndOfRow(row)).toBeUndefined();
  });

  it("takes the amount straight after the words, not one further along the row", () => {
    const row = findRow(page("1", "a", "Gross receipts or sales", "1,412,600", "b", "Less returns and allowances", "5,000", "1c", "1,407,600"), /Gross receipts or sales/)!;
    expect(amountAfterWords(row)).toBe(1_412_600);
  });

  it("when nothing is typed after the words, the next amount on the row is not borrowed", () => {
    const row = findRow(page("1", "a", "Gross receipts or sales", "b", "Less returns and allowances", "5,000"), /Gross receipts or sales/)!;
    expect(amountAfterWords(row)).toBeNull();
  });

  it("a short number straight after the words is left for the owner to type", () => {
    const row = findRow(page("1", "a", "Gross receipts or sales", "85", "b", "Less returns"), /Gross receipts or sales/)!;
    expect(amountAfterWords(row)).toBeNull();
  });

  it("does not find words that are not on the page", () => {
    expect(findRow(page("7", "Compensation of officers"), /Depreciation/)).toBeUndefined();
  });
});
