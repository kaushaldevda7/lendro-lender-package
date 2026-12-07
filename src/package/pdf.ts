/**
 * Draws the package as a PDF, on US Letter pages, in the approved design's layout.
 * Made in the browser from the package model. Nothing is sent anywhere.
 */

import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { shown, type PackageModel, type SpreadRow } from "./model";

const INK = rgb(0.059, 0.106, 0.176);
const GREY = rgb(0.275, 0.318, 0.373);
const LINE = rgb(0.867, 0.882, 0.902);
const BAND = rgb(0.965, 0.969, 0.973);
const GREEN = rgb(0.043, 0.42, 0.31);
const W = 612;
const H = 792;
const LEFT = 48;
const RIGHT = W - 48;

/** The built-in PDF fonts cover Western European letters. Anything else a user typed is shown as "?". */
function safe(text: string): string {
  return text
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[^\x20-\x7E -ÿ–—•]/g, "?");
}

const dollars = (amount: number) => `$${Math.round(amount).toLocaleString("en-US")}`;
const times = (amount: number | null) => (amount === null ? "n/a" : `${amount.toFixed(2)}x`);

class Sheet {
  y = H - 56;
  constructor(
    readonly page: PDFPage,
    readonly regular: PDFFont,
    readonly bold: PDFFont,
  ) {}

  text(text: string, x: number, size: number, options: { bold?: boolean; color?: ReturnType<typeof rgb>; right?: boolean; y?: number } = {}) {
    const font = options.bold ? this.bold : this.regular;
    const clean = safe(text);
    const width = font.widthOfTextAtSize(clean, size);
    this.page.drawText(clean, { x: options.right ? x - width : x, y: options.y ?? this.y, size, font, color: options.color ?? INK });
  }

  /** Text that wraps inside a width. Returns the number of lines drawn and moves down past them. */
  paragraph(text: string, x: number, width: number, size: number, options: { bold?: boolean; color?: ReturnType<typeof rgb> } = {}): number {
    const font = options.bold ? this.bold : this.regular;
    const words = safe(text).split(/\s+/);
    const lines: string[] = [];
    let line = "";
    for (const word of words) {
      const next = line === "" ? word : `${line} ${word}`;
      if (font.widthOfTextAtSize(next, size) > width && line !== "") {
        lines.push(line);
        line = word;
      } else line = next;
    }
    if (line !== "") lines.push(line);
    for (const l of lines) {
      this.page.drawText(l, { x, y: this.y, size, font, color: options.color ?? INK });
      this.y -= size * 1.45;
    }
    return lines.length;
  }

  rule(y = this.y, color = LINE) {
    this.page.drawLine({ start: { x: LEFT, y }, end: { x: RIGHT, y }, thickness: 0.75, color });
  }

  band(height: number) {
    this.page.drawRectangle({ x: LEFT, y: this.y - 5, width: RIGHT - LEFT, height, color: BAND });
  }

  footer(model: PackageModel, pageNumber: number, pageCount: number) {
    this.rule(58);
    this.text(model.footer, LEFT, 7.5, { color: GREY, y: 44 });
    this.text(`Page ${pageNumber} of ${pageCount}`, RIGHT, 7.5, { color: GREY, right: true, y: 44 });
  }
}

/** The year columns sit at the right; three years or fewer. */
function yearColumns(count: number): number[] {
  return Array.from({ length: count }, (_, i) => RIGHT - (count - 1 - i) * 78);
}

function tableHead(sheet: Sheet, first: string, second: string | null, years: number[], secondX: number) {
  sheet.band(16);
  sheet.text(first, LEFT + 6, 7.5, { bold: true, color: GREY });
  if (second) sheet.text(second, secondX, 7.5, { bold: true, color: GREY });
  yearColumns(years.length).forEach((x, i) => sheet.text(String(years[i]), x - 6, 7.5, { bold: true, color: GREY, right: true }));
  sheet.y -= 17;
}

function tableRow(sheet: Sheet, row: SpreadRow, years: number[], secondX: number | null, size: number, gap: number) {
  if (row.total) sheet.band(gap - 2);
  sheet.text(row.label, LEFT + 6, size, { bold: row.total === true });
  if (secondX !== null) sheet.text(row.source, secondX, size - 1, { color: GREY });
  yearColumns(years.length).forEach((x, i) => {
    const mark = row.changed?.[i] ? " *" : "";
    sheet.text(shown(row.amounts[i] ?? null, row.as) + mark, x - 6, size, { bold: row.total === true, right: true });
  });
  sheet.y -= gap;
  sheet.rule(sheet.y + gap - 5.5);
}

export async function packagePdf(model: PackageModel): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`Loan request summary: ${safe(model.businessName)}`);
  doc.setProducer("Lendro");
  doc.setCreator("Lendro");
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const newPage = () => new Sheet(doc.addPage([W, H]), regular, bold);
  const years = model.years;
  const span = years.length === 1 ? `Tax year ${years[0]}` : `Tax years ${years[0]} to ${years[years.length - 1]}`;
  const anyChanged = model.sections.some((s) => s.rows.some((r) => r.changed?.some(Boolean)));

  // ---- Page 1: the summary ----
  const one = newPage();
  one.text("LOAN REQUEST SUMMARY", LEFT, 8, { bold: true, color: GREEN });
  one.y -= 24;
  one.text(model.businessName, LEFT, 20, { bold: true });
  one.y -= 16;
  one.text(`Prepared ${model.prepared}  |  ${span}`, LEFT, 9, { color: GREY });
  one.y -= 14;
  one.rule();
  one.y -= 22;

  const facts: Array<[string, string]> = [
    ["Amount requested", dollars(model.request.amount)],
    ["Rate, assumed", `${model.request.ratePercent}%`],
    ["Term", `${model.request.termYears} years`],
    ["Monthly payment", dollars(model.request.monthlyPayment)],
  ];
  facts.forEach(([label, value], i) => {
    const x = LEFT + i * 129;
    one.text(label, x, 8, { color: GREY });
    one.text(value, x, 14, { bold: true, y: one.y - 18 });
  });
  one.y -= 40;
  if (model.request.purpose !== "") {
    one.text("Purpose.", LEFT, 9.5, { bold: true });
    const saved = one.y;
    one.paragraph(model.request.purpose, LEFT + 48, RIGHT - LEFT - 48, 9.5);
    one.y = Math.min(one.y, saved - 14);
  }
  one.y -= 8;

  const tiles: Array<[string, string, string]> = [
    [`Debt service coverage, ${model.headline.year}`, times(model.headline.businessCoverage), "Cash available over new loan payments"],
    [`Global coverage, ${model.headline.year}`, times(model.headline.globalCoverage), "Business and owner together"],
    [`Cash available, ${model.headline.year}`, dollars(model.headline.cashAvailable), "For debt payments, before the new loan"],
  ];
  const tileWidth = (RIGHT - LEFT - 16) / 3;
  tiles.forEach(([label, value, sub], i) => {
    const x = LEFT + i * (tileWidth + 8);
    one.page.drawRectangle({ x, y: one.y - 62, width: tileWidth, height: 70, borderColor: LINE, borderWidth: 0.75 });
    one.text(label, x + 10, 8, { color: GREY, y: one.y - 8 });
    one.text(value, x + 10, 20, { bold: true, y: one.y - 34 });
    one.text(sub, x + 10, 7.5, { color: GREY, y: one.y - 50 });
  });
  one.y -= 90;

  one.text("Three years at a glance", LEFT, 11, { bold: true });
  one.text(`SBA minimums: coverage ${times(model.minimums.business)}, global ${times(model.minimums.global)}`, RIGHT, 8, { color: GREY, right: true });
  one.y -= 18;
  tableHead(one, "ITEM", null, years, 0);
  for (const row of model.glance) tableRow(one, row, years, null, 9.5, 17);
  one.y -= 14;

  one.text("Loans after closing", LEFT, 11, { bold: true });
  one.y -= 18;
  one.band(16);
  one.text("LOAN", LEFT + 6, 7.5, { bold: true, color: GREY });
  one.text("PAYMENT A MONTH", 360, 7.5, { bold: true, color: GREY, right: true });
  one.text("AFTER CLOSING", 380, 7.5, { bold: true, color: GREY });
  one.y -= 17;
  for (const loan of model.loans.slice(0, 9)) {
    one.text(`${loan.name}${loan.after === "New" ? "" : ` (${loan.whose.toLowerCase()})`}`, LEFT + 6, 9.5);
    one.text(dollars(loan.monthlyPayment), 360, 9.5, { right: true });
    one.text(loan.after, 380, 9.5, { color: loan.after === "Continues" ? INK : GREY });
    one.y -= 16;
    one.rule(one.y + 10.5);
  }
  if (model.loans.length > 9) {
    one.text(`${model.loans.length - 9} more loans are listed in the Excel file.`, LEFT + 6, 8.5, { color: GREY });
    one.y -= 14;
  }
  one.y -= 12;

  if (model.points.length > 0 && one.y > 150) {
    one.text("Points to raise with your lender", LEFT, 11, { bold: true });
    one.y -= 17;
    for (const point of model.points) {
      if (one.y < 80) break;
      one.text("•", LEFT + 4, 9.5);
      one.paragraph(point, LEFT + 16, RIGHT - LEFT - 16, 9.5);
      one.y -= 2;
    }
  }

  // ---- Page 2: the spread ----
  const two = newPage();
  two.text(model.businessName, LEFT, 9, { color: GREY });
  two.y -= 22;
  two.text("Three-year spread with sources", LEFT, 17, { bold: true });
  two.y -= 15;
  two.text(`${span}  |  Amounts in US dollars`, LEFT, 9, { color: GREY });
  two.y -= 18;
  const sourceX = 232;
  tableHead(two, "ITEM", "SOURCE", years, sourceX);
  const rowCount = model.sections.reduce((n, s) => n + s.rows.length + 1, 0);
  const gap = Math.max(12.5, Math.min(16.5, (two.y - 110) / rowCount));
  for (const section of model.sections) {
    two.y -= 3;
    two.text(section.title, LEFT + 6, 9.5, { bold: true });
    two.text(section.from, sourceX, 8.5, { color: GREY });
    two.y -= gap;
    two.rule(two.y + gap - 5.5);
    for (const row of section.rows) tableRow(two, row, years, sourceX, 9, gap);
  }
  two.y -= 6;
  two.paragraph(
    `* Living costs${model.otherBusiness ? " and the other business's figures" : ""} were typed in by the borrower, not read from a tax return.${anyChanged ? " A figure marked * was typed or changed by the borrower. Page 3 lists each one." : " Every other figure comes from the form line shown, as filed, or is calculated from those figures. No figure read from a return was changed."}`,
    LEFT,
    RIGHT - LEFT,
    8,
    { color: GREY },
  );

  // ---- Page 3: this year so far, changes, and how the numbers are worked out ----
  const three = newPage();
  three.text(model.businessName, LEFT, 9, { color: GREY });
  three.y -= 22;
  three.text("This year so far, and how the numbers are worked out", LEFT, 17, { bold: true });
  three.y -= 26;

  const heading = (text: string) => {
    three.text(text, LEFT, 11, { bold: true });
    three.y -= 17;
  };
  const body = (text: string) => {
    three.paragraph(text, LEFT, RIGHT - LEFT, 9.5);
    three.y -= 3;
  };

  heading("This year so far");
  if (model.soFar) {
    body(`From the borrower's own bookkeeping${model.soFar.through === "" ? "" : `, through ${model.soFar.through}`}. Not read from a tax return.`);
    for (const row of model.soFar.rows) {
      three.text(row.label, LEFT + 6, 9.5);
      three.text(dollars(row.amount), 330, 9.5, { right: true });
      three.y -= 15;
      three.rule(three.y + 10);
    }
  } else body("The borrower did not enter this year's figures. A lender will ask for an interim statement no more than 120 days old.");
  three.y -= 10;

  if (model.otherBusiness) {
    heading("Another business the owner holds");
    body(`${model.otherBusiness.name}: cash for debt payments ${dollars(model.otherBusiness.cashAvailable)} a year, debt payments ${dollars(model.otherBusiness.debtAnnualPayments)} a year. Entered by the borrower and counted in global coverage.`);
    three.y -= 10;
  }

  heading("Figures typed or changed by the borrower");
  if (model.changedByBorrower.length === 0) body("None. Every figure from a return is shown as filed.");
  for (const line of model.changedByBorrower.slice(0, 12)) body(line);
  three.y -= 10;

  heading("How the numbers are worked out");
  body("Cash available for debt payments is the return's business income, plus depreciation, plus interest. A corporation that pays its own income tax has that tax taken off.");
  body("Debt service coverage is cash available divided by one year of payments on the new loan and on business loans that stay in place.");
  body("Global coverage adds the owner's wages, takes off personal income tax and household living costs, and divides by one year of all payments, household loans included.");
  body("Debt to worth is total liabilities divided by equity, at the end of each tax year.");
  three.y -= 10;

  heading("The lending rules used");
  for (const rule of model.rules) body(`${rule.value}: ${rule.what} Source: ${rule.source}. Checked ${rule.checkedOn}.`);
  body(`${times(model.minimums.bankTarget)} is a common bank target, not an SBA rule. Each lender sets its own.`);

  const pages = [one, two, three];
  pages.forEach((sheet, i) => sheet.footer(model, i + 1, pages.length));
  return doc.save();
}
