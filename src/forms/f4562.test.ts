import { describe, expect, it } from "vitest";
import { pagesOf, truthOf } from "../testing/pdf";
import { readF4562s } from "./f4562";
import { readFile } from "./readFile";

const returns = "tests/fixtures/returns/";

describe.each(["form-fields", "printed-text"])("Form 4562, %s copy of the made-up sample", (kind) => {
  it("reads the total line", async () => {
    const truth = truthOf<{ taxYear: number; line22Total: number }>(`${returns}harbor-street-bakery-4562-2025.truth.json`);
    const forms = readF4562s(await pagesOf(`${returns}harbor-street-bakery-4562-2025-${kind}.pdf`));
    expect(forms).toHaveLength(1);
    expect(forms[0]!.taxYear).toBe(truth.taxYear);
    expect(forms[0]!.total?.amount).toBe(truth.line22Total);
    expect(forms[0]!.total?.source.printedLine).toBe("22");
    expect(forms[0]!.total?.source.pageNumber).toBe(2);
  });
});

describe("Form 4562, other files", () => {
  it("a blank form has no total, and a return without the form has none", async () => {
    const blank = readF4562s(await pagesOf("tests/fixtures/irs-blank/2025/f4562.pdf"));
    expect(blank).toEqual([{ taxYear: 2025, total: null }]);
    expect(readF4562s(await pagesOf(`${returns}harbor-street-bakery-1120s-2025-form-fields.pdf`))).toEqual([]);
  });

  it("is found inside a return's own file, and two forms in one file are kept apart", async () => {
    const business = await pagesOf(`${returns}harbor-street-bakery-1120s-2025-form-fields.pdf`);
    const form = await pagesOf(`${returns}harbor-street-bakery-4562-2025-form-fields.pdf`);
    const together = readFile([...business, ...form]);
    expect(together.kind).toBe("1120-S");
    expect(together.kind === "1120-S" && together.f4562?.map((f) => f.total?.amount)).toEqual([43_900]);
    expect(readF4562s([...form, ...form])).toHaveLength(2);
  });
});
