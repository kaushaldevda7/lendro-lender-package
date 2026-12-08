import { describe, expect, it } from "vitest";
import { readFile } from "../forms/readFile";
import { pagesOf } from "../testing/pdf";
import { describeFile, summaryLine } from "./describe";

const returns = "tests/fixtures/returns/";

async function row(path: string, name: string) {
  const pages = await pagesOf(path);
  return describeFile(name, pages.length, readFile(pages));
}

describe("what the Upload step says about a file", () => {
  it("names the form and the tax year", async () => {
    const r = await row(`${returns}harbor-street-bakery-1120s-2025-form-fields.pdf`, "Bakery 2025.pdf");
    expect(r).toEqual({
      ok: true,
      title: "Form 1120-S, tax year 2025",
      detail: "Bakery 2025.pdf · 5 pages",
      signal: { form: "1120-S", year: 2025 },
    });
    expect((await row(`${returns}harbor-street-bakery-1120-2025-printed-text.pdf`, "c.pdf")).title).toBe("Form 1120, tax year 2025");
    expect((await row(`${returns}sample-owner-1040-2025-form-fields.pdf`, "p.pdf")).title).toBe("Form 1040, tax year 2025");
  });

  it("names a schedule or K-1 dropped on its own", async () => {
    expect((await row(`${returns}harbor-street-bakery-1120s-k1-2025-form-fields.pdf`, "k.pdf")).title).toBe(
      "Schedule K-1 (Form 1120-S), tax year 2025",
    );
    expect((await row(`${returns}harbor-street-bakery-1120s-k1-2025-form-fields.pdf`, "k.pdf")).detail).toBe("k.pdf · 1 page");
    expect((await row(`${returns}sample-owner-schedule-c-2025-form-fields.pdf`, "c.pdf")).title).toBe(
      "Schedule C (Form 1040), tax year 2025",
    );
    expect((await row(`${returns}sample-owner-schedule-e-2025-form-fields.pdf`, "e.pdf")).title).toBe(
      "Schedule E (Form 1040), tax year 2025",
    );
  });

  it("names a partnership return and a partner's K-1", async () => {
    expect((await row(`${returns}harbor-street-bakery-1065-2025-form-fields.pdf`, "p.pdf")).title).toBe("Form 1065, tax year 2025");
    expect((await row(`${returns}harbor-street-bakery-1065-k1-partner-one-2025-printed-text.pdf`, "k.pdf")).title).toBe(
      "Schedule K-1 (Form 1065), tax year 2025",
    );
  });

  it("names Form 4562 dropped on its own", async () => {
    expect((await row(`${returns}harbor-street-bakery-4562-2025-form-fields.pdf`, "d.pdf")).title).toBe("Form 4562, tax year 2025");
  });

  it("says plainly when a file cannot be used, and what to do", () => {
    expect(describeFile("old return.pdf", 12, { kind: "scan" })).toMatchObject({
      ok: false,
      title: "This file can't be read",
      detail: "old return.pdf looks like a scan or a photo. You can type its numbers yourself, below.",
    });
    expect(describeFile("notes.docx", 0, { kind: "unopenable" }).title).toBe("This file can't be opened");
    expect(describeFile("w2.pdf", 1, { kind: "other" }).detail).toBe("w2.pdf is not Form 1040, 1120-S, 1065 or 1120.");
  });

  it("the counter signal never carries the file's name", async () => {
    const r = await row(`${returns}sample-owner-1040-2025-form-fields.pdf`, "Jane Doe 2025.pdf");
    expect(JSON.stringify(r.signal)).not.toContain("Jane");
    expect(r.signal).toEqual({ form: "1040", year: 2025 });
  });

  it("counts only the files that were read", () => {
    const ok = { ok: true, title: "", detail: "", signal: { form: "1040" as const, year: 2025 } };
    expect(summaryLine([ok])).toBe("1 file read on this computer. Nothing was uploaded.");
    expect(summaryLine([ok, ok, { ...ok, ok: false }])).toBe("2 files read on this computer. Nothing was uploaded.");
  });

  it("names the pages when one file holds several returns, and counts the file once", () => {
    const first = describeFile("all years.pdf", 10, { kind: "other" }, { firstPage: 1, lastPage: 5, later: false });
    const second = describeFile("all years.pdf", 10, { kind: "4562", f4562: [] }, { firstPage: 6, lastPage: 6, later: true });
    expect(first.detail).toBe("all years.pdf · pages 1 to 5");
    expect(second.detail).toBe("all years.pdf · page 6");
    expect(summaryLine([{ ...first, ok: true }, second])).toBe("1 file read on this computer. Nothing was uploaded.");
  });
});
