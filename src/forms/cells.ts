/**
 * Finding an amount by the small line label printed beside its box, for forms where the words of a line run over
 * several rows or share a row with another column (Form 1040 and its schedules).
 *
 * A cell is accepted only when two things agree: the printed label next to the box (such as "16a"), and the
 * line's words printed to the left of it, on the same row or just above. If the IRS renumbers a line, the rule
 * stops matching and the owner is asked to type the number. It is never read from the wrong box.
 */

import { readAmount, type PageContent, type PageText } from "../readers/page";
import type { FoundLine, FoundLines } from "./lines";

export interface CellRule {
  /** The label printed beside the box. More than one when the IRS has renumbered the line between years. */
  labels: readonly string[];
  /** Words of the line, printed left of the label, on its row or a few rows above. */
  words: RegExp;
}

function labelsFor(page: PageContent, rule: CellRule): PageText[] {
  return page.texts.filter((label) => {
    if (!rule.labels.includes(label.text.trim())) return false;
    // The words may be printed as several pieces, so each row left of the label is joined before it is tested.
    const left = page.texts.filter(
      (w) => w.text.trim() !== "" && w.x < label.x && w.y >= label.y - 3 && w.y <= label.y + 40,
    );
    return left.some((anchor) => {
      const row = left.filter((w) => Math.abs(w.y - anchor.y) <= 3.5).sort((a, b) => a.x - b.x);
      return rule.words.test(row.map((w) => w.text.trim()).join(" "));
    });
  });
}

function cellAmount(page: PageContent, label: PageText): { amount: number | null | undefined; fieldName: string } {
  if (page.fields.length > 0) {
    // The box starts just right of the label, and sits a little higher than the label's baseline.
    const boxes = page.fields
      .filter((f) => f.left >= label.x - 2 && f.left - label.x <= 45 && Math.abs(f.middleY - (label.y + 4)) <= 6)
      .sort((a, b) => a.left - b.left);
    if (boxes.length === 0) return { amount: undefined, fieldName: "" };
    return { amount: readAmount(boxes[0]!.value), fieldName: boxes[0]!.name };
  }
  // Printed as plain text: whatever is printed inside the box is the amount.
  const inBox = page.texts.filter(
    (t) => t !== label && !/^[\s.]*$/.test(t.text) && t.x > label.x + 8 && t.x < label.x + 110 && Math.abs(t.y - label.y) <= 5,
  );
  if (inBox.length === 0) return { amount: null, fieldName: "" };
  if (inBox.length > 1) return { amount: undefined, fieldName: "" };
  return { amount: readAmount(inBox[0]!.text), fieldName: "" };
}

/** Reads every rule from the pages given. A line found on more than one page must say the same thing on each. */
export function readCells<Name extends string, Form extends string>(
  pages: readonly PageContent[],
  rules: Record<Name, CellRule>,
  form: Form,
): FoundLines<Name, Form> {
  const lines: Partial<Record<Name, FoundLine<Form>>> = {};
  const missing: Name[] = [];

  for (const name of Object.keys(rules) as Name[]) {
    const rule = rules[name];
    const found: Array<FoundLine<Form>> = [];
    let unreadable = false;
    for (const page of pages) {
      const labels = labelsFor(page, rule);
      if (labels.length > 1) unreadable = true;
      if (labels.length !== 1) continue;
      const label = labels[0]!;
      const cell = cellAmount(page, label);
      if (cell.amount === undefined) {
        unreadable = true;
        continue;
      }
      const words = page.texts.find((w) => rule.words.test(w.text))?.text.trim() ?? rule.words.source;
      found.push({
        amount: cell.amount,
        source: { form, pageNumber: page.pageNumber, printedLine: label.text.trim(), fieldName: cell.fieldName, rowText: words },
      });
    }
    const typed = found.filter((line) => line.amount !== null);
    const disagree = new Set(typed.map((line) => line.amount)).size > 1;
    if (unreadable || disagree || found.length === 0) missing.push(name);
    else lines[name] = typed[0] ?? found[0]!;
  }
  return { lines, missing };
}
