/**
 * A return printed with "fit to page" comes out smaller or larger than the form, and moved on the sheet.
 * Every printed sample is read at several sizes here, and must give exactly what it gives at real size.
 */

import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { atFormSize, type PageContent } from "../readers/page";
import { pagesOf } from "../testing/pdf";
import { readFile } from "./readFile";

const FOLDER = "tests/fixtures/returns";
const FILES = readdirSync(FOLDER).filter((name) => name.endsWith(".pdf"));

/** The same page as a printer would put it on the sheet at another size, moved right and up. */
function printedAt(page: PageContent, size: number, right: number, up: number): PageContent {
  const x = (value: number) => value * size + right;
  const y = (value: number) => value * size + up;
  return {
    pageNumber: page.pageNumber,
    fields: page.fields.map((f) => ({ ...f, left: x(f.left), right: x(f.right), middleY: y(f.middleY) })),
    texts: page.texts.map((t) => ({ ...t, x: x(t.x), y: y(t.y), width: (t.width ?? 0) * size })),
  };
}

/** Positions differ by a hair after the round trip, so only what was read is compared, not where. */
const withoutPlaces = (read: unknown): unknown => JSON.parse(JSON.stringify(read, (key, value) => (key === "pageNumber" ? undefined : value)));

describe("a return printed smaller or larger than the form", () => {
  for (const name of FILES) {
    it(`${name} reads the same at every size`, async () => {
      const pages = await pagesOf(`${FOLDER}/${name}`);
      const atRealSize = withoutPlaces(readFile(pages));
      for (const [size, right, up] of [[0.95, 15, 20], [0.88, 37, 48], [0.8, 61, 79], [0.7, 92, 119], [0.6, 122, 158], [1.1, -30, -40]] as const) {
        const printed = pages.map((page) => atFormSize(printedAt(page, size, right, up)));
        expect(withoutPlaces(readFile(printed)), `at ${size}`).toEqual(atRealSize);
      }
    }, 60000);
  }
});

describe("atFormSize", () => {
  it("leaves a page with little on it alone", () => {
    const page: PageContent = { pageNumber: 1, fields: [], texts: [{ text: "Statement 1", x: 100, y: 700, width: 60 }] };
    expect(atFormSize(page)).toBe(page);
  });
});
