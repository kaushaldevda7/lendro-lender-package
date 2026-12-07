/**
 * Finding the lines of a form's main page, shared by every form.
 *
 * A line is found by the words printed on its row, not by the field's internal name and not by the line number,
 * so the same rule keeps working when a tax program renames fields or the IRS renumbers lines. It works for a
 * page saved with form fields and for a page printed as plain text.
 */

import { readAmount, rowText, type PageContent, type PageField } from "../readers/page";
import { amountAfterWords, amountAtEndOfRow, findRow } from "../readers/textRows";

export interface LineRule {
  /** Words that appear on the line's row. */
  rowHas: RegExp;
  /** Which amount on that row is the line's: the first one after the words, or the one at the right-hand end. */
  pick: "leftmost" | "rightmost";
  /** The line as printed on the 2025 form, for showing the source. */
  printedLine: string;
}

export interface FoundLine<Form extends string = string> {
  /** The amount. Null when the line is empty. */
  amount: number | null;
  /** Where it came from, for the Review step. fieldName is empty when the value was read from printed text. */
  source: { form: Form; pageNumber: number; printedLine: string; fieldName: string; rowText: string };
}

export interface FoundLines<Name extends string, Form extends string> {
  lines: Partial<Record<Name, FoundLine<Form>>>;
  /** Lines that could not be found or read, so the user is asked to type them. */
  missing: Name[];
}

export function readLines<Name extends string, Form extends string>(
  page: PageContent,
  rules: Record<Name, LineRule>,
  form: Form,
): FoundLines<Name, Form> {
  const lines: Partial<Record<Name, FoundLine<Form>>> = {};
  const missing: Name[] = [];
  const printed = page.fields.length === 0;
  const rows = page.fields.map((field) => ({ field, text: rowText(page, field) }));

  for (const name of Object.keys(rules) as Name[]) {
    const rule = rules[name];
    let amount: number | null | undefined;
    let fieldName = "";
    let text = "";

    if (printed) {
      const row = findRow(page, rule.rowHas);
      if (row) {
        amount = rule.pick === "leftmost" ? amountAfterWords(row) : amountAtEndOfRow(row);
        text = row.text;
      }
    } else {
      const onRow = rows.filter((row) => rule.rowHas.test(row.text));
      if (onRow.length > 0) {
        const byLeft = (a: { field: PageField }, b: { field: PageField }) => a.field.left - b.field.left;
        const sorted = [...onRow].sort(byLeft);
        const chosen = rule.pick === "leftmost" ? sorted[0]! : sorted[sorted.length - 1]!;
        amount = readAmount(chosen.field.value);
        fieldName = chosen.field.name;
        text = chosen.text;
      }
    }

    if (amount === undefined) missing.push(name);
    else lines[name] = { amount, source: { form, pageNumber: page.pageNumber, printedLine: rule.printedLine, fieldName, rowText: text } };
  }
  return { lines, missing };
}

/** The tax year printed in "For calendar year 2025 ...". Null when the page does not say. */
export function calendarYear(page: PageContent): number | null {
  const all = page.texts.map((t) => t.text).join(" ");
  const match = /For calendar year (20\d\d)/.exec(all);
  return match ? Number(match[1]) : null;
}

/** In plain words, the lines of a main page that the owner still has to type. */
export function linesToAsk<Name extends string>(found: FoundLines<Name, string>): string[] {
  const empty = (Object.entries(found.lines) as Array<[Name, FoundLine]>).filter(([, line]) => line.amount === null);
  return [...found.missing, ...empty.map(([name]) => name)].map((name) => `page 1: ${name}`);
}
