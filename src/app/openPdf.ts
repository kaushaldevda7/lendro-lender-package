/**
 * Opens a PDF the user chose, inside their own browser, and returns its pages as plain data.
 * The file is read from memory. It is not sent anywhere: this module makes no network request.
 */

import { getDocument, GlobalWorkerOptions } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import type { PageContent } from "../readers/page";
import { needsPassword, readPage } from "../readers/pdfjs";

// pdf.js does its heavy work in a background worker. The worker file is served from Lendro's own address.
GlobalWorkerOptions.workerSrc = workerUrl;

/**
 * Returns "password" when the file needs a password to open, and null when it is not a PDF that can be opened.
 * Lendro never asks for the password: the user saves a copy without one.
 */
export async function pagesOfFile(file: Blob): Promise<PageContent[] | "password" | null> {
  try {
    const data = new Uint8Array(await file.arrayBuffer());
    // Only the text and the form fields are needed, so fonts are not drawn and no helper files are fetched.
    const task = getDocument({ data, useSystemFonts: true, disableFontFace: true, useWasm: false });
    const pdf = await task.promise;
    const pages: PageContent[] = [];
    for (let n = 1; n <= pdf.numPages; n += 1) pages.push(await readPage(await pdf.getPage(n)));
    await task.destroy();
    return pages;
  } catch (error) {
    return needsPassword(error) ? "password" : null;
  }
}
