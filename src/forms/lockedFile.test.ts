/**
 * A known reading trap: a PDF with a password. A file that needs a password to open is named as such, so the
 * user can save a copy without one. A file that is only locked against editing reads like any other.
 */

import { describe, expect, it } from "vitest";
import { describeFile } from "../app/describe";
import { needsPassword } from "../readers/pdfjs";
import { pagesOf } from "../testing/pdf";
import { readFile } from "./readFile";

const LOCKED = "tests/fixtures/locked/harbor-street-bakery-1120s-2025";
const PLAIN = "tests/fixtures/returns/harbor-street-bakery-1120s-2025-form-fields.pdf";

const failure = (path: string): Promise<unknown> =>
  pagesOf(path).then(
    () => undefined,
    (error: unknown) => error,
  );

describe("a PDF with a password", () => {
  it("is told apart from a file that is not a PDF", async () => {
    expect(needsPassword(await failure(`${LOCKED}-password-to-open.pdf`))).toBe(true);
    expect(needsPassword(await failure("tests/fixtures/README.md"))).toBe(false);
    expect(needsPassword(undefined)).toBe(false);
  });

  it("is named on the Upload step, with what to do", () => {
    expect(describeFile("2025 return.pdf", 0, { kind: "unopenable", password: true })).toMatchObject({
      ok: false,
      title: "This file has a password",
      detail: "2025 return.pdf is locked. Open it with its password, print it to a new PDF, and add that copy.",
    });
    expect(describeFile("notes.docx", 0, { kind: "unopenable" }).detail).toBe("notes.docx is not a PDF, or it is damaged.");
  });

  it("reads a file locked only against editing exactly like the copy with no lock", async () => {
    const read = readFile(await pagesOf(`${LOCKED}-password-to-change.pdf`));
    expect(read.kind).toBe("1120-S");
    expect(read).toEqual(readFile(await pagesOf(PLAIN)));
  });
});
