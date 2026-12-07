import { describe, expect, it } from "vitest";
import { readFile } from "../forms/readFile";
import { pagesOf } from "../testing/pdf";
import { describeFile } from "./describe";
import { checkInputs, SAMPLE_FORM } from "./loanForm";
import { buildReview, withChange, yearFigures } from "./review";
import { fromSavedText, toSavedText } from "./saved";
import type { LoadedFile } from "./Upload";
import { runCheck } from "../engine/check";

const returns = "tests/fixtures/returns/";

async function sampleFiles(): Promise<LoadedFile[]> {
  const files: LoadedFile[] = [];
  let id = 1;
  for (const year of [2023, 2024, 2025]) {
    for (const name of [`harbor-street-bakery-1120s-${year}-form-fields.pdf`, `harbor-street-owner-1040-${year}-form-fields.pdf`]) {
      const pages = await pagesOf(returns + name);
      const dropped = readFile(pages);
      files.push({ id: id++, sample: false, row: describeFile(name, pages.length, dropped), dropped });
    }
  }
  return files;
}

describe("Save this check", () => {
  it("a saved check opens to the same answer", async () => {
    const files = await sampleFiles();
    const changes = withChange({}, "depreciation", 2025, 43_900);
    const saved = toSavedText({ files, changes, form: SAMPLE_FORM }, new Date(2026, 11, 7));
    const opened = fromSavedText(saved)!;

    expect(opened.form).toEqual(SAMPLE_FORM);
    expect(opened.changes).toEqual(changes);
    expect(opened.files.map((f) => f.row.title)).toEqual(files.map((f) => f.row.title));

    const answer = (f: LoadedFile[], c: typeof changes) => {
      const review = buildReview(f.map((x) => x.dropped as Exclude<LoadedFile["dropped"], { kind: "unopenable" }>));
      return runCheck(checkInputs(SAMPLE_FORM, yearFigures(review, c)!)!);
    };
    expect(answer(opened.files, opened.changes)).toEqual(answer(files, changes));
  });

  it("the file holds numbers and answers, and no page of a return", async () => {
    const saved = toSavedText({ files: await sampleFiles(), changes: {}, form: SAMPLE_FORM }, new Date(2026, 11, 7));
    expect(saved).toContain('"what":"lendro-check"');
    expect(saved).toContain('"saved":"2026-12-07"');
    expect(saved).not.toContain("%PDF");
    expect(saved).not.toContain('"texts"');
    expect(saved.length).toBeLessThan(60_000);
  });

  it("refuses a file that is not a saved check, or is damaged", async () => {
    expect(fromSavedText("not json")).toBeNull();
    expect(fromSavedText('{"what":"something else","version":1,"files":[]}')).toBeNull();
    expect(fromSavedText('{"what":"lendro-check","version":2,"files":[]}')).toBeNull();
    expect(fromSavedText('{"what":"lendro-check","version":1,"files":[{"row":{"ok":"yes"},"dropped":{}}]}')).toBeNull();
    // A file that claims to be a return but has no result inside cannot build the Review table.
    expect(fromSavedText('{"what":"lendro-check","version":1,"files":[{"row":{"ok":true,"title":"t","detail":"d"},"dropped":{"kind":"1120-S"}}]}')).toBeNull();
  });

  it("an opened check is never treated as the free sample, whatever the file says", () => {
    const opened = fromSavedText(
      JSON.stringify({ what: "lendro-check", version: 1, files: [{ sample: true, row: { ok: false, title: "t", detail: "d" }, dropped: { kind: "scan" } }] }),
    )!;
    expect(opened.files[0]!.sample).toBe(false);
  });

  it("ignores changes and answers of the wrong kind instead of trusting them", () => {
    const opened = fromSavedText(
      JSON.stringify({ what: "lendro-check", version: 1, files: [], changes: { "depreciation:2025": 5, "__proto__:1": 1, "interest:2025": "9" }, form: { amount: 500, rate: "9.5", loans: [{ name: "Truck", pay: "600", paidOff: "no" }, "junk"], other: { has: "true" } } }),
    )!;
    expect(opened.changes).toEqual({ "depreciation:2025": 5 });
    expect(opened.form.amount).toBe("");
    expect(opened.form.rate).toBe("9.5");
    expect(opened.form.loans).toEqual([{ name: "Truck", pay: "600", paidOff: false, business: true }]);
    expect(opened.form.other.has).toBe(false);
    expect(opened.form.living).toBe("36,000");
  });
});
