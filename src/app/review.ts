/**
 * The Review step's table, as plain data: one row for each number the check uses, one column for each tax year,
 * and for every cell the amount that was read and where it came from. Pure, so it is tested without a browser.
 *
 * The user's own changes are kept apart from what was read, so the package can say which numbers they changed.
 */

import { cashAvailableFromCCorporationReturn, cashAvailableFromReturn } from "../engine/cashAvailable";
import type { YearFigures } from "../engine/check";
import type { FoundLine } from "../forms/lines";
import type { ReadFile } from "../forms/readFile";
import type { BusinessKind } from "../forms/yearFigures";

export type RowId =
  | "grossReceipts"
  | "officerCompensation"
  | "interest"
  | "mortgageInterest"
  | "otherInterest"
  | "depreciation"
  | "businessIncome"
  | "corporateTax"
  | "totalAssets"
  | "totalLiabilities"
  | "wages"
  | "personalTax";

export type Group = "Business income" | "Balance sheet" | "Owner";

export interface Cell {
  /** What was read. Null when nothing was read for this year. */
  amount: number | null;
  /** Where it was read from, in plain words. Empty when nothing was read. */
  where: string;
  /** The words printed on that line of the form, as read from the user's own PDF. Absent when there are none to show. */
  printed?: string;
}

export interface Row {
  id: RowId;
  group: Group;
  label: string;
  /** The form the row comes from, shown under the label. */
  from: string;
  /** True when the check cannot run without this number. */
  required: boolean;
  /** True when an empty box on the return means "none", so it counts as zero. */
  emptyMeansNone: boolean;
  /** The words printed on the form beside this number, for an owner who has to type it. */
  look?: string;
  cells: Record<number, Cell>;
}

export interface Review {
  businessKind: BusinessKind | null;
  /** Oldest first, at most three. */
  years: number[];
  rows: Row[];
  /** Things the user should know, in plain words. */
  notes: string[];
  /** Where Form 4562's total differs from the depreciation on the return. Shown on Review and in the package. */
  depreciationDifferences: string[];
  /** What the K-1s say for each year: each owner's share, share of income and cash taken out. */
  owners: Record<number, OwnerShare[]>;
}

export interface OwnerShare {
  /** The owner's share of the business, as a percentage. */
  percent: number | null;
  /** The owner's share of the business's income. */
  income: number | null;
  /** Cash the owner took out of the business. */
  distributions: number | null;
}

/** The user's typed changes: "rowId:year" -> amount. */
export type Changes = Readonly<Record<string, number>>;

const where = (line: FoundLine | undefined, year: number): string =>
  line && line.amount !== null
    ? `Form ${line.source.form} (${year}), page ${line.source.pageNumber}, line ${line.source.printedLine}`
    : "";

interface RowSpec {
  id: RowId;
  group: Group;
  label: string;
  from: string;
  required: boolean;
  emptyMeansNone?: boolean;
  /** The words printed on the form beside this number, and its line on the 2025 form, for an owner who types it. */
  look?: string;
}

const SPECS: Record<BusinessKind, RowSpec[]> = {
  "S corporation": [
    { id: "grossReceipts", group: "Business income", label: "Gross receipts", from: "Form 1120-S", required: false, look: `"Gross receipts or sales" (line 1a on the 2025 form)` },
    { id: "officerCompensation", group: "Business income", label: "Officer compensation", from: "Form 1120-S", required: true, look: `"Compensation of officers" (line 7 on the 2025 form)` },
    { id: "interest", group: "Business income", label: "Interest expense", from: "Form 1120-S", required: true, look: `"Interest" (line 13 on the 2025 form)` },
    { id: "depreciation", group: "Business income", label: "Depreciation", from: "Form 1120-S", required: true, look: `"Depreciation from Form 4562" (line 14 on the 2025 form)` },
    { id: "businessIncome", group: "Business income", label: "Ordinary business income", from: "Form 1120-S", required: true, look: `"Ordinary business income (loss)" (line 22 on the 2025 form)` },
    { id: "totalAssets", group: "Balance sheet", label: "Total assets", from: "Schedule L", required: false, look: `"Total assets", end of tax year` },
    { id: "totalLiabilities", group: "Balance sheet", label: "Total liabilities", from: "Schedule L, liability lines added up", required: false },
    { id: "wages", group: "Owner", label: "Wages", from: "Form 1040", required: false, look: `"Add lines 1a through 1h" (line 1z on the 2025 form)` },
    { id: "personalTax", group: "Owner", label: "Personal income tax", from: "Form 1040", required: true, look: `"This is your total tax" (line 24 on the 2025 form)` },
  ],
  "C corporation": [
    { id: "grossReceipts", group: "Business income", label: "Gross receipts", from: "Form 1120", required: false, look: `"Gross receipts or sales" (line 1a on the 2025 form)` },
    { id: "officerCompensation", group: "Business income", label: "Officer compensation", from: "Form 1120", required: true, look: `"Compensation of officers" (line 12 on the 2025 form)` },
    { id: "interest", group: "Business income", label: "Interest expense", from: "Form 1120", required: true, look: `"Interest" (line 18 on the 2025 form)` },
    { id: "depreciation", group: "Business income", label: "Depreciation", from: "Form 1120", required: true, look: `"Depreciation from Form 4562" (line 20 on the 2025 form)` },
    { id: "businessIncome", group: "Business income", label: "Taxable income before loss deduction", from: "Form 1120", required: true, look: `"Taxable income before net operating loss deduction and special deductions" (line 28 on the 2025 form)` },
    { id: "corporateTax", group: "Business income", label: "The corporation's income tax", from: "Form 1120", required: true, look: `"Total tax" (line 31 on the 2025 form)` },
    { id: "totalAssets", group: "Balance sheet", label: "Total assets", from: "Schedule L", required: false, look: `"Total assets", end of tax year` },
    { id: "totalLiabilities", group: "Balance sheet", label: "Total liabilities", from: "Schedule L, liability lines added up", required: false },
    { id: "wages", group: "Owner", label: "Wages", from: "Form 1040", required: false, look: `"Add lines 1a through 1h" (line 1z on the 2025 form)` },
    { id: "personalTax", group: "Owner", label: "Personal income tax", from: "Form 1040", required: true, look: `"This is your total tax" (line 24 on the 2025 form)` },
  ],
  partnership: [
    { id: "grossReceipts", group: "Business income", label: "Gross receipts", from: "Form 1065", required: false, look: `"Gross receipts or sales" (line 1a on the 2025 form)` },
    { id: "officerCompensation", group: "Business income", label: "Guaranteed payments to partners", from: "Form 1065", required: false, emptyMeansNone: true, look: `"Guaranteed payments to partners" (line 10 on the 2025 form)` },
    { id: "interest", group: "Business income", label: "Interest expense", from: "Form 1065", required: true, look: `"Interest" (line 15 on the 2025 form)` },
    { id: "depreciation", group: "Business income", label: "Depreciation", from: "Form 1065", required: true, look: `"Depreciation", after the part reported elsewhere is taken off (line 16c on the 2025 form)` },
    { id: "businessIncome", group: "Business income", label: "Ordinary business income", from: "Form 1065", required: true, look: `"Ordinary business income (loss)" (line 23 on the 2025 form)` },
    { id: "totalAssets", group: "Balance sheet", label: "Total assets", from: "Schedule L", required: false, look: `"Total assets", end of tax year` },
    { id: "totalLiabilities", group: "Balance sheet", label: "Total liabilities", from: "Schedule L, liability lines added up", required: false },
    { id: "wages", group: "Owner", label: "Wages", from: "Form 1040", required: false, look: `"Add lines 1a through 1h" (line 1z on the 2025 form)` },
    { id: "personalTax", group: "Owner", label: "Personal income tax", from: "Form 1040", required: true, look: `"This is your total tax" (line 24 on the 2025 form)` },
  ],
  "sole proprietor": [
    { id: "grossReceipts", group: "Business income", label: "Gross receipts", from: "Schedule C", required: false, look: `"Gross receipts or sales" (line 1 on the 2025 form)` },
    { id: "mortgageInterest", group: "Business income", label: "Mortgage interest", from: "Schedule C", required: false, emptyMeansNone: true, look: `"Mortgage (paid to banks, etc.)" (line 16a on the 2025 form)` },
    { id: "otherInterest", group: "Business income", label: "Other interest", from: "Schedule C", required: false, emptyMeansNone: true, look: `"Other" interest (line 16b on the 2025 form)` },
    { id: "depreciation", group: "Business income", label: "Depreciation", from: "Schedule C", required: false, emptyMeansNone: true, look: `"Depreciation and section 179 expense deduction" (line 13 on the 2025 form)` },
    { id: "businessIncome", group: "Business income", label: "Net profit", from: "Schedule C", required: true, look: `"Net profit or (loss)" (line 31 on the 2025 form)` },
    { id: "wages", group: "Owner", label: "Household wages", from: "Form 1040", required: true, look: `"Add lines 1a through 1h" (line 1z on the 2025 form)` },
    { id: "personalTax", group: "Owner", label: "Personal income tax", from: "Form 1040", required: true, look: `"This is your total tax" (line 24 on the 2025 form)` },
  ],
};

type Found = Partial<Record<RowId, Cell>>;

/**
 * The words of a form line as they are shown on the Review step: without dot leaders, without the amounts typed on
 * the row, and with the line number shown once.
 */
export function printedWords(rowText: string): string {
  let words = rowText
    .replace(/(\s\.)+(?=\s|$)/g, " ")
    .split(/\s+/)
    .filter((piece) => !/^\(?-?\d{1,3}(,\d{3})+\)?$/.test(piece));
  // The line number is printed at both ends of a row: once is enough.
  if (words.length > 2 && words[words.length - 1] === words[0] && /^\d{1,2}[a-z]?$/.test(words[0]!)) words = words.slice(0, -1);
  const text = words.join(" ").trim();
  return text.length > 120 ? `${text.slice(0, 117).trimEnd()}...` : text;
}

function put(found: Found, id: RowId, line: FoundLine | undefined, year: number): void {
  if (!line || line.amount === null) return;
  const printed = printedWords(line.source.rowText);
  found[id] = printed === "" ? { amount: line.amount, where: where(line, year) } : { amount: line.amount, where: where(line, year), printed };
}

export function buildReview(files: readonly ReadFile[]): Review {
  const notes: string[] = [];
  const kinds = new Set<BusinessKind>();
  for (const f of files) {
    if (f.kind === "1120-S" && f.result.page1) kinds.add("S corporation");
    if (f.kind === "1120" && f.result.page1) kinds.add("C corporation");
    if (f.kind === "1065" && f.result.page1) kinds.add("partnership");
    if (f.kind === "1040" && f.result.scheduleCs.length > 0) kinds.add("sole proprietor");
  }
  const order: BusinessKind[] = ["S corporation", "C corporation", "partnership", "sole proprietor"];
  const businessKind = order.find((k) => kinds.has(k)) ?? null;
  if (kinds.size > 1) notes.push(`More than one kind of business return was added. The check uses the ${businessKind}.`);
  if (!businessKind) {
    return { businessKind: null, years: [], rows: [], notes: ["No business return was read yet. Add Form 1120-S, Form 1065, Form 1120 or Schedule C."], depreciationDifferences: [], owners: {} };
  }

  const byYear = new Map<number, Found>();
  const at = (year: number): Found => {
    if (!byYear.has(year)) byYear.set(year, {});
    return byYear.get(year)!;
  };
  const businessYears = new Set<number>();
  let unknownYear = false;

  for (const f of files) {
    if (f.kind === "1120-S" && businessKind === "S corporation" && f.result.page1) {
      const year = f.result.page1.taxYear;
      if (year === null) { unknownYear = true; continue; }
      if (businessYears.has(year)) { notes.push(`Two business returns for ${year} were added. The first one is used.`); continue; }
      businessYears.add(year);
      const l = f.result.page1.lines;
      const found = at(year);
      put(found, "grossReceipts", l.grossReceipts, year);
      put(found, "officerCompensation", l.officerCompensation, year);
      put(found, "interest", l.interest, year);
      put(found, "depreciation", l.depreciation, year);
      put(found, "businessIncome", l.ordinaryBusinessIncome, year);
      const sheet = f.result.scheduleL;
      if (sheet?.rows.totalAssets?.endOfYear != null) {
        found.totalAssets = { amount: sheet.rows.totalAssets.endOfYear, where: `Form 1120-S (${year}), Schedule L, total assets, end of year` };
      }
      if (sheet && sheet.totalLiabilities.endOfYear !== null && sheet.missing.length === 0) {
        found.totalLiabilities = { amount: sheet.totalLiabilities.endOfYear, where: `Form 1120-S (${year}), Schedule L, liability lines added together, end of year` };
      }
    }
    if (f.kind === "1120" && businessKind === "C corporation" && f.result.page1) {
      const year = f.result.page1.taxYear;
      if (year === null) { unknownYear = true; continue; }
      if (businessYears.has(year)) { notes.push(`Two business returns for ${year} were added. The first one is used.`); continue; }
      businessYears.add(year);
      const l = f.result.page1.lines;
      const found = at(year);
      put(found, "grossReceipts", l.grossReceipts, year);
      put(found, "officerCompensation", l.officerCompensation, year);
      put(found, "interest", l.interest, year);
      put(found, "depreciation", l.depreciation, year);
      put(found, "businessIncome", l.taxableIncomeBeforeLossDeduction, year);
      put(found, "corporateTax", l.totalTax, year);
      const sheet = f.result.scheduleL;
      if (sheet?.rows.totalAssets?.endOfYear != null) {
        found.totalAssets = { amount: sheet.rows.totalAssets.endOfYear, where: `Form 1120 (${year}), Schedule L, total assets, end of year` };
      }
      if (sheet && sheet.totalLiabilities.endOfYear !== null && sheet.missing.length === 0) {
        found.totalLiabilities = { amount: sheet.totalLiabilities.endOfYear, where: `Form 1120 (${year}), Schedule L, liability lines added together, end of year` };
      }
    }
    if (f.kind === "1065" && businessKind === "partnership" && f.result.page1) {
      const year = f.result.page1.taxYear;
      if (year === null) { unknownYear = true; continue; }
      if (businessYears.has(year)) { notes.push(`Two business returns for ${year} were added. The first one is used.`); continue; }
      businessYears.add(year);
      const l = f.result.page1.lines;
      const found = at(year);
      put(found, "grossReceipts", l.grossReceipts, year);
      put(found, "officerCompensation", l.guaranteedPayments, year);
      put(found, "interest", l.interest, year);
      put(found, "depreciation", l.depreciation, year);
      put(found, "businessIncome", l.ordinaryBusinessIncome, year);
      const sheet = f.result.scheduleL;
      if (sheet?.rows.totalAssets?.endOfYear != null) {
        found.totalAssets = { amount: sheet.rows.totalAssets.endOfYear, where: `Form 1065 (${year}), Schedule L, total assets, end of year` };
      }
      if (sheet && sheet.totalLiabilities.endOfYear !== null && sheet.missing.length === 0) {
        found.totalLiabilities = { amount: sheet.totalLiabilities.endOfYear, where: `Form 1065 (${year}), Schedule L, liability lines added together, end of year` };
      }
    }
    if (f.kind === "1040") {
      if (businessKind === "sole proprietor") {
        if (f.result.scheduleCs.length > 1) notes.push("More than one Schedule C was added. The first one is used: one business for now.");
        const c = f.result.scheduleCs[0];
        const year = c?.taxYear ?? null;
        if (c && year === null) unknownYear = true;
        if (c && year !== null) {
          if (businessYears.has(year)) notes.push(`Two Schedule Cs for ${year} were added. The first one is used.`);
          else {
            businessYears.add(year);
            const found = at(year);
            put(found, "grossReceipts", c.lines.grossReceipts, year);
            put(found, "mortgageInterest", c.lines.mortgageInterest, year);
            put(found, "otherInterest", c.lines.otherInterest, year);
            put(found, "depreciation", c.lines.depreciation, year);
            put(found, "businessIncome", c.lines.netProfit, year);
          }
        }
      }
      const own = f.result.form1040;
      if (own && own.taxYear !== null) {
        const found = at(own.taxYear);
        put(found, "wages", own.lines.wages, own.taxYear);
        put(found, "personalTax", own.lines.totalTax, own.taxYear);
      }
    }
  }
  if (businessKind === "partnership") {
    notes.push("A partnership has more than one owner. For now the check counts one owner's household, with all partners' guaranteed payments.");
  }
  if (unknownYear) notes.push("The tax year of one return could not be read, so it was left out.");

  const years = [...businessYears].sort((a, b) => a - b).slice(-3);
  if (years.length > 0 && years.length < 3) {
    notes.push(`A lender asks for three years of returns. ${years.length === 1 ? "One year was" : "Two years were"} added.`);
  }
  for (let i = 1; i < years.length; i += 1) {
    if (years[i]! - years[i - 1]! > 1) notes.push(`The return for ${years[i]! - 1} is missing.`);
  }

  const rows: Row[] = SPECS[businessKind].map((spec) => ({
    ...spec,
    emptyMeansNone: spec.emptyMeansNone ?? false,
    cells: Object.fromEntries(years.map((year) => [year, byYear.get(year)?.[spec.id] ?? { amount: null, where: "" }])),
  }));
  // The K-1s: each owner's share for each year, checked against the return.
  const owners: Record<number, OwnerShare[]> = {};
  for (const f of files) {
    if (f.kind === "1120-S" && businessKind === "S corporation") {
      for (const k of f.result.k1s) {
        if (k.taxYear !== null) (owners[k.taxYear] ??= []).push({ percent: k.allocationPercent, income: k.ordinaryBusinessIncome, distributions: k.distributions });
      }
    }
    if (f.kind === "1065" && businessKind === "partnership") {
      for (const k of f.result.k1s) {
        if (k.taxYear !== null) (owners[k.taxYear] ??= []).push({ percent: k.profitSharePercent, income: k.ordinaryBusinessIncome, distributions: k.distributions });
      }
    }
  }
  for (const year of years) {
    const shares = owners[year] ?? [];
    const whole = wholeBusiness(shares);
    const income = byYear.get(year)?.businessIncome?.amount ?? null;
    if (whole && income !== null && shares.every((o) => o.income !== null)) {
      const added = shares.reduce((sum, o) => sum + o.income!, 0);
      // Each K-1 is rounded to the dollar, so a difference of a dollar for each K-1 is not a disagreement.
      if (Math.abs(added - income) > shares.length) {
        notes.push(`For ${year}, the K-1s add up to ${money(added)} of income but the return shows ${money(income)}. Check that the files belong together.`);
      }
    }
    if (businessKind === "S corporation" && shares.length > 0 && !whole) {
      const known = shares.filter((o) => o.percent !== null);
      if (known.length > 0) {
        notes.push(`The ${year} K-1${known.length === 1 ? ` shows a ${known[0]!.percent}% share` : "s do not add up to 100%"}. The check counts the whole business and one owner's household for now.`);
      }
    }
  }

  // Form 4562 against the depreciation on the return. Only when a year has exactly one Form 4562 with a total,
  // because a return with several (one for each activity) cannot be matched to one line.
  const depreciationDifferences: string[] = [];
  const formName = SPECS[businessKind].find((spec) => spec.id === "depreciation")!.from;
  for (const year of years) {
    const forms = files.flatMap((f) => ("f4562" in f && f.f4562 ? f.f4562 : [])).filter((form) => form.taxYear === year && form.total !== null);
    const onReturn = byYear.get(year)?.depreciation?.amount ?? null;
    if (forms.length !== 1 || onReturn === null) continue;
    const onForm = forms[0]!.total!.amount!;
    if (onForm !== onReturn) {
      depreciationDifferences.push(`For ${year}, depreciation is ${money(onReturn)} on ${formName} and ${money(onForm)} on Form 4562. The check uses ${money(onReturn)}.`);
    }
  }
  notes.push(...depreciationDifferences);

  return { businessKind, years, rows, notes, depreciationDifferences, owners };
}

/** True when the K-1s on file cover the whole business: their shares add up to 100%. */
export function wholeBusiness(shares: readonly OwnerShare[]): boolean {
  if (shares.length === 0 || shares.some((o) => o.percent === null)) return false;
  return Math.abs(shares.reduce((sum, o) => sum + o.percent!, 0) - 100) < 0.01;
}

/** Cash all owners took out in a year. Null unless the K-1s on file cover the whole business. */
export function distributions(review: Review, year: number): number | null {
  const shares = review.owners[year] ?? [];
  if (!wholeBusiness(shares)) return null;
  return shares.reduce((sum, o) => sum + (o.distributions ?? 0), 0);
}

const key = (id: RowId, year: number) => `${id}:${year}`;

/** The amount the check uses for a cell: the user's change, or what was read, or zero where empty means none. */
export function valueOf(review: Review, changes: Changes, id: RowId, year: number): number | null {
  const changed = changes[key(id, year)];
  if (changed !== undefined) return changed;
  const row = review.rows.find((r) => r.id === id);
  if (!row) return null;
  const read = row.cells[year]?.amount ?? null;
  return read === null && row.emptyMeansNone ? 0 : read;
}

export function isChanged(changes: Changes, id: RowId, year: number): boolean {
  return changes[key(id, year)] !== undefined;
}

export function withChange(changes: Changes, id: RowId, year: number, amount: number | null): Changes {
  const next = { ...changes };
  if (amount === null) delete next[key(id, year)];
  else next[key(id, year)] = amount;
  return next;
}

/** The cells the check cannot run without and that have no number yet. */
export function stillNeeded(review: Review, changes: Changes): Array<{ id: RowId; label: string; year: number }> {
  const out: Array<{ id: RowId; label: string; year: number }> = [];
  for (const row of review.rows) {
    if (!row.required) continue;
    for (const year of review.years) {
      if (valueOf(review, changes, row.id, year) === null) out.push({ id: row.id, label: row.label, year });
    }
  }
  return out;
}

/** One year's cash available, from the reviewed numbers. Null when a number it needs is missing. */
export function cashAvailable(review: Review, changes: Changes, year: number): number | null {
  const v = (id: RowId) => valueOf(review, changes, id, year);
  if (review.businessKind === "C corporation") {
    return cashAvailableFromCCorporationReturn({
      businessIncome: v("businessIncome"),
      depreciation: v("depreciation"),
      interest: v("interest"),
      incomeTax: v("corporateTax"),
    });
  }
  if (review.businessKind === "sole proprietor") {
    const mortgage = v("mortgageInterest");
    const other = v("otherInterest");
    return cashAvailableFromReturn({
      businessIncome: v("businessIncome"),
      depreciation: v("depreciation"),
      interest: mortgage === null || other === null ? null : mortgage + other,
    });
  }
  return cashAvailableFromReturn({ businessIncome: v("businessIncome"), depreciation: v("depreciation"), interest: v("interest") });
}

/** What the owners took in wages: officer compensation for a corporation, guaranteed payments for a partnership, the household's wages for a sole proprietor. */
export function ownerWages(review: Review, changes: Changes, year: number): number | null {
  return valueOf(review, changes, review.businessKind === "sole proprietor" ? "wages" : "officerCompensation", year);
}

/** The years in the shape the check takes. Null until every needed number is there. */
export function yearFigures(review: Review, changes: Changes): YearFigures[] | null {
  if (review.years.length === 0) return null;
  const out: YearFigures[] = [];
  for (const year of review.years) {
    const cash = cashAvailable(review, changes, year);
    const wages = ownerWages(review, changes, year);
    const tax = valueOf(review, changes, "personalTax", year);
    if (cash === null || wages === null || tax === null) return null;
    // The check takes wages and tax as amounts paid, never below zero.
    out.push({ year, cashAvailable: cash, ownerWages: Math.max(0, wages), personalIncomeTax: Math.max(0, tax) });
  }
  return out;
}

/** Whole dollars with thousands separators. A negative amount is shown in brackets, as on a return. */
export function money(amount: number): string {
  const whole = Math.round(Math.abs(amount)).toLocaleString("en-US");
  return amount < 0 ? `(${whole})` : whole;
}

/** Reads what a user typed as an amount. Returns null for an empty box and undefined when it is not a number. */
export function typedAmount(text: string): number | null | undefined {
  const t = text.trim();
  if (t === "") return null;
  const negative = /^\(.*\)$/.test(t) || t.startsWith("-");
  const digits = t.replace(/^\(|\)$/g, "").replace(/^-/, "").replace(/[$,\s]/g, "");
  if (!/^\d+(\.\d+)?$/.test(digits)) return undefined;
  return negative ? -Number(digits) : Number(digits);
}
