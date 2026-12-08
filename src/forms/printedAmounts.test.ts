/**
 * Tax programs print the same amount in different ways: "184,200", "184,200.", "184,200.00", "$184,200".
 * Every printed sample is read with its amounts rewritten each way, and must give exactly the same figures.
 */

import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { readAmount, type PageContent } from "../readers/page";
import { pagesOf } from "../testing/pdf";
import { readFile } from "./readFile";

const FOLDER = "tests/fixtures/returns";
const FILES = readdirSync(FOLDER).filter((name) => name.endsWith("printed-text.pdf"));

/** A typed amount on the samples: digits with commas, or three digits and more. A year in a heading is left alone. */
const isAmount = (text: string) => /^\(?\d{1,3}(,\d{3})+\)?$|^\(?\d{3,}\)?$/.test(text) && !/^(19|20)\d\d$/.test(text);

function rewritten(pages: readonly PageContent[], how: (amount: string) => string): PageContent[] {
  return pages.map((page) => ({ ...page, texts: page.texts.map((t) => (isAmount(t.text.trim()) ? { ...t, text: how(t.text.trim()) } : t)) }));
}

const WAYS: Record<string, (amount: string) => string> = {
  "a dot after whole dollars": (a) => `${a}.`,
  "cents": (a) => `${a}.00`,
  "a dollar sign": (a) => `$${a}`,
  "a dollar sign and a space": (a) => `$ ${a}`,
  "no commas": (a) => a.replace(/,/g, ""),
};

describe("amounts printed the way different tax programs print them", () => {
  for (const [way, how] of Object.entries(WAYS)) {
    it(`reads every sample the same with ${way}`, async () => {
      for (const name of FILES) {
        const pages = await pagesOf(`${FOLDER}/${name}`);
        const figures = (read: unknown) => JSON.parse(JSON.stringify(read, (key, value) => (key === "source" ? undefined : value)));
        expect(figures(readFile(rewritten(pages, how))), name).toEqual(figures(readFile(pages)));
      }
    }, 120000);
  }
});

describe("readAmount", () => {
  it("reads whole dollars printed with a dot after them", () => {
    expect(readAmount("184,200.")).toBe(184200);
    expect(readAmount("(41,500.)")).toBe(-41500);
    expect(readAmount("500.")).toBe(500);
  });
  it("does not take a numbered point for an amount", () => {
    expect(readAmount("7.")).toBeUndefined();
    expect(readAmount("12.")).toBeUndefined();
  });
});
