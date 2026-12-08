/**
 * Turns one page of a PDF, opened with pdf.js, into plain PageContent.
 * This is the only file that knows about pdf.js. It works the same in the browser and in tests.
 */

import { atFormSize, type PageContent, type PageField, type PageText } from "./page";

/** The few parts of a pdf.js page this reader uses. */
export interface PdfJsPage {
  pageNumber: number;
  getAnnotations(): Promise<
    Array<{ subtype?: string; fieldType?: string; fieldName?: string; fieldValue?: unknown; rect?: number[] }>
  >;
  getTextContent(): Promise<{ items: object[] }>;
}

export async function readPage(page: PdfJsPage): Promise<PageContent> {
  const annotations = await page.getAnnotations();
  const fields: PageField[] = [];
  for (const a of annotations) {
    if (a.subtype !== "Widget" || a.fieldType !== "Tx" || !a.rect || a.rect.length < 4) continue;
    const [x0, y0, x1, y1] = a.rect as [number, number, number, number];
    fields.push({
      name: a.fieldName ?? "",
      value: typeof a.fieldValue === "string" ? a.fieldValue : "",
      left: Math.min(x0, x1),
      right: Math.max(x0, x1),
      middleY: (y0 + y1) / 2,
    });
  }

  const content = await page.getTextContent();
  const texts: PageText[] = [];
  for (const raw of content.items) {
    const item = raw as { str?: unknown; transform?: unknown; width?: unknown };
    if (typeof item.str !== "string" || !Array.isArray(item.transform)) continue;
    const [, , , , x, y] = item.transform as number[];
    texts.push({ text: item.str, x: x ?? 0, y: y ?? 0, width: typeof item.width === "number" ? item.width : 0 });
  }

  return atFormSize({ pageNumber: page.pageNumber, fields, texts });
}

/**
 * True when pdf.js refused a file because it needs a password to open. A file that is only locked against
 * editing opens without one and is read like any other.
 */
export function needsPassword(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { name?: unknown }).name === "PasswordException";
}
