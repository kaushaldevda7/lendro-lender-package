/**
 * A known reading trap: a balance sheet split across two pages, assets on one and liabilities on the next.
 * The lines on the second page are asked for. They are never counted as zero, no total of liabilities is given,
 * and no other page's numbers are put in their place.
 */

import { describe, expect, it } from "vitest";
import type { PageContent } from "../readers/page";
import { pagesOf } from "../testing/pdf";
import { isScheduleL } from "./scheduleL";
import { readFile } from "./readFile";

const RETURNS = "tests/fixtures/returns";

/** Cuts the balance sheet page in two at the "Liabilities" heading, as a tax program does when the page runs out. */
function split(pages: PageContent[]): PageContent[] {
  const at = pages.findIndex(isScheduleL);
  const page = pages[at]!;
  const cut = page.texts.find((t) => /^Liabilities and (Shareholders|Stockholders)/i.test(t.text.trim()))!.y + 6;
  const upper = { ...page, texts: page.texts.filter((t) => t.y > cut), fields: page.fields.filter((f) => f.middleY > cut) };
  const lower = { ...page, texts: page.texts.filter((t) => t.y <= cut), fields: page.fields.filter((f) => f.middleY <= cut) };
  return [...pages.slice(0, at), upper, lower, ...pages.slice(at + 1)].map((p, index) => ({ ...p, pageNumber: index + 1 }));
}

describe("a balance sheet split across two pages", () => {
  for (const name of ["harbor-street-bakery-1120s-2025-form-fields", "harbor-street-bakery-1120s-2025-printed-text", "harbor-street-bakery-1120-2025-printed-text"]) {
    it(`asks for the lines on the second page and gives no total (${name})`, async () => {
      const whole = await pagesOf(`${RETURNS}/${name}.pdf`);
      const before = readFile(whole);
      const after = readFile(split(whole));
      if ((before.kind !== "1120-S" && before.kind !== "1120") || after.kind !== before.kind) throw new Error("not read as the same return");
      const was = before.result.scheduleL!;
      const now = after.result.scheduleL!;

      // The first page still reads as it did.
      expect(now.rows.totalAssets).toEqual(was.rows.totalAssets);
      expect(after.result.page1).toEqual(before.result.page1);

      // Every liability line is asked for, none is read as zero or empty, and there is no total.
      const liabilities = ["accountsPayable", "debtDueWithinOneYear", "otherCurrentLiabilities", "loansFromShareholders", "debtDueAfterOneYear", "otherLiabilities"] as const;
      expect([...now.missing].sort()).toEqual([...liabilities].sort());
      for (const line of liabilities) expect(now.rows[line]).toBeUndefined();
      expect(now.totalLiabilities).toEqual({ beginningOfYear: null, endOfYear: null });
      for (const line of liabilities) expect(after.result.toAsk).toContain(`balance sheet: ${line}`);
    });
  }
});
