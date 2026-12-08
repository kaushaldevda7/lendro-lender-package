/**
 * A known reading trap: the state return saved in the same PDF as the federal one. A state return repeats the
 * federal line names with its own amounts, and often has its own balance sheet. None of its numbers may be read
 * as the federal return's, wherever the state pages sit in the file.
 *
 * The state return here is made up (tools/make_sample_state.py) and is written as the worst case.
 */

import { describe, expect, it } from "vitest";
import { describeFile } from "../app/describe";
import type { PageContent } from "../readers/page";
import { pagesOf } from "../testing/pdf";
import { isStatePage, readFile, readFiles, type ReadFile } from "./readFile";

const RETURNS = "tests/fixtures/returns";
const state = () => pagesOf("tests/fixtures/state/made-up-state-s-corporation-return-2025.pdf");

const together = (...files: PageContent[][]): PageContent[] => files.flat().map((page, index) => ({ ...page, pageNumber: index + 1 }));
const withoutPlaces = (read: ReadFile | ReadFile[]): unknown => JSON.parse(JSON.stringify(read, (key, value) => (key === "pageNumber" ? undefined : value)));

describe("a state return in the same PDF", () => {
  for (const kind of ["form-fields", "printed-text"]) {
    it(`changes nothing in the federal return, before it or after it (${kind})`, async () => {
      const federal = await pagesOf(`${RETURNS}/harbor-street-bakery-1120s-2025-${kind}.pdf`);
      const k1 = await pagesOf(`${RETURNS}/harbor-street-bakery-1120s-k1-2025-${kind}.pdf`);
      const alone = withoutPlaces(readFile(together(federal, k1)));
      for (const pages of [together(federal, k1, await state()), together(await state(), federal, k1)]) {
        expect(withoutPlaces(readFile(pages))).toEqual(alone);
        const parts = readFiles(pages);
        expect(parts).toHaveLength(1);
        expect(withoutPlaces(parts[0]!.read)).toEqual(alone);
      }
    });
  }

  it("changes nothing in three federal years, each followed by its state return", async () => {
    const years = [];
    for (const year of [2023, 2024, 2025]) years.push(await pagesOf(`${RETURNS}/harbor-street-bakery-1120s-${year}-printed-text.pdf`));
    const s = await state();
    const parts = readFiles(together(years[0]!, s, years[1]!, s, years[2]!, s));
    expect(withoutPlaces(parts.map((p) => p.read))).toEqual(withoutPlaces(years.map((pages) => readFile(pages))));
  });

  it("changes nothing in a partnership, a corporation or a personal return", async () => {
    for (const name of ["harbor-street-bakery-1065-2025", "harbor-street-bakery-1120-2025", "sample-owner-1040-2025", "harbor-street-bakery-4562-2025"]) {
      const federal = await pagesOf(`${RETURNS}/${name}-printed-text.pdf`);
      const alone = withoutPlaces(readFile(federal));
      expect(withoutPlaces(readFile(together(federal, await state()))), name).toEqual(alone);
      expect(withoutPlaces(readFile(together(await state(), federal))), name).toEqual(alone);
    }
  });

  it("a state return on its own is named, and no number is read from it", async () => {
    const read = readFile(await state());
    expect(read).toEqual({ kind: "other", state: true });
    expect(describeFile("state.pdf", 5, read)).toMatchObject({
      ok: false,
      title: "This looks like a state return",
      detail: "state.pdf is not a federal return. Add Form 1040, 1120-S, 1065 or 1120.",
    });
  });

  it("no page of a federal form is taken for a state page", async () => {
    const { readdirSync } = await import("node:fs");
    const folders = [RETURNS, ...[2023, 2024, 2025, 2026].map((year) => `tests/fixtures/irs-blank/${year}`)];
    for (const folder of folders) {
      for (const name of readdirSync(folder).filter((n) => n.endsWith(".pdf"))) {
        for (const page of await pagesOf(`${folder}/${name}`)) expect(isStatePage(page), `${name} page ${page.pageNumber}`).toBe(false);
      }
    }
  }, 120000);
});
