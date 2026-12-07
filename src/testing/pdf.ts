/** Test helper: opens a PDF from the test files and returns every page as plain PageContent. Used by tests only. */

import { readFileSync } from "node:fs";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import type { PageContent } from "../readers/page";
import { readPage } from "../readers/pdfjs";

export async function pagesOf(path: string): Promise<PageContent[]> {
  const pdf = await getDocument({ data: new Uint8Array(readFileSync(path)), useSystemFonts: true }).promise;
  const pages: PageContent[] = [];
  for (let n = 1; n <= pdf.numPages; n += 1) pages.push(await readPage(await pdf.getPage(n)));
  return pages;
}

export function truthOf<T>(path: string): T {
  return JSON.parse(readFileSync(path, "utf8")) as T;
}
