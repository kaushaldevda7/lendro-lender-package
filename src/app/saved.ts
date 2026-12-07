/**
 * "Save this check": the user's check written to a small file on their own computer, and read back from it.
 * The file holds the numbers that were read, the user's changes and their loan answers. It never holds a tax
 * return, and it is never sent anywhere.
 */

import { EMPTY_FORM, type LoanForm } from "./loanForm";
import { buildReview, type Changes } from "./review";
import type { LoadedFile } from "./Upload";

export interface SavedCheck {
  files: LoadedFile[];
  changes: Changes;
  form: LoanForm;
}

const MARK = "lendro-check";
const VERSION = 1;

export function toSavedText(check: SavedCheck, today: Date): string {
  return JSON.stringify({ what: MARK, version: VERSION, saved: today.toISOString().slice(0, 10), ...check });
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const text = (value: unknown, fallback: string): string => (typeof value === "string" ? value.slice(0, 500) : fallback);

/** A form from a file: every box is taken only if it is the right kind of thing, and anything else keeps its empty value. */
function formFrom(value: unknown): LoanForm {
  const v = isRecord(value) ? value : {};
  const soFar = isRecord(v.soFar) ? v.soFar : {};
  const other = isRecord(v.other) ? v.other : {};
  const loans = Array.isArray(v.loans) ? v.loans.filter(isRecord).slice(0, 40) : [];
  return {
    businessName: text(v.businessName, ""),
    amount: text(v.amount, ""),
    rate: text(v.rate, ""),
    term: text(v.term, ""),
    purpose: text(v.purpose, ""),
    loans: loans.map((loan) => ({ name: text(loan.name, ""), pay: text(loan.pay, ""), paidOff: loan.paidOff === true, business: loan.business !== false })),
    living: text(v.living, EMPTY_FORM.living),
    soFar: {
      through: text(soFar.through, ""),
      sales: text(soFar.sales, ""),
      profit: text(soFar.profit, ""),
      depreciation: text(soFar.depreciation, ""),
      interest: text(soFar.interest, ""),
      owns: text(soFar.owns, ""),
      owes: text(soFar.owes, ""),
    },
    other: { has: other.has === true, name: text(other.name, ""), cash: text(other.cash, ""), debt: text(other.debt, "") },
  };
}

/** Reads a saved check. Returns null when the file is not one, or is damaged, so nothing half-read is ever shown. */
export function fromSavedText(fileText: string): SavedCheck | null {
  let data: unknown;
  try {
    data = JSON.parse(fileText);
  } catch {
    return null;
  }
  if (!isRecord(data) || data.what !== MARK || data.version !== VERSION || !Array.isArray(data.files)) return null;

  const files: LoadedFile[] = [];
  for (const [index, item] of data.files.entries()) {
    if (!isRecord(item) || !isRecord(item.row) || !isRecord(item.dropped)) return null;
    const { row, dropped } = item;
    if (typeof row.ok !== "boolean" || typeof row.title !== "string" || typeof row.detail !== "string" || typeof dropped.kind !== "string") return null;
    // An opened check never counts as Lendro's own sample files, whatever the file says, so the free sample
    // package cannot be had for other numbers by editing a saved file.
    files.push({ ...(item as unknown as LoadedFile), id: -(index + 1), sample: false });
  }

  const changes: Record<string, number> = {};
  if (isRecord(data.changes)) {
    for (const [key, amount] of Object.entries(data.changes)) {
      if (/^[a-zA-Z]+:\d{4}$/.test(key) && typeof amount === "number" && Number.isFinite(amount)) changes[key] = amount;
    }
  }

  // The numbers inside each file are used by the Review step. If they are damaged, building the table fails here
  // and the whole file is refused.
  try {
    buildReview(files.flatMap((f) => (f.dropped.kind === "unopenable" ? [] : [f.dropped])));
  } catch {
    return null;
  }
  return { files, changes, form: formFrom(data.form) };
}
