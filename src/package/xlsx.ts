/**
 * Writes the package as an Excel file. The calculated lines are real formulas, so a lender can follow each one.
 * Made in the browser from the package model. Nothing is sent anywhere.
 *
 * An .xlsx file is a zip of small XML files. Only what is needed is written here: text, numbers, formulas,
 * bold, and three number formats.
 */

import { strToU8, zipSync } from "fflate";
import type { PackageModel, SpreadRow } from "./model";

type Style = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
// 0 plain, 1 bold, 2 money, 3 money bold, 4 times, 5 times bold, 6 shown in brackets, 7 percent
const STYLE_OF = { money: [2, 3], times: [4, 5], minus: [6, 6] } as const;

interface Cell {
  text?: string;
  number?: number;
  formula?: string;
  style?: Style;
}

const esc = (text: string) =>
  text.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function column(index: number): string {
  let name = "";
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
  return name;
}

function sheetXml(rows: Cell[][], widths: number[]): string {
  const cols = widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("");
  const body = rows
    .map((cells, r) => {
      const xml = cells
        .map((cell, c) => {
          const ref = `${column(c)}${r + 1}`;
          const style = cell.style ? ` s="${cell.style}"` : "";
          if (cell.formula !== undefined) {
            const cached = cell.number === undefined || !Number.isFinite(cell.number) ? "" : `<v>${cell.number}</v>`;
            return `<c r="${ref}"${style}><f>${esc(cell.formula)}</f>${cached}</c>`;
          }
          if (cell.number !== undefined && Number.isFinite(cell.number)) return `<c r="${ref}"${style}><v>${cell.number}</v></c>`;
          if (cell.text !== undefined && cell.text !== "") return `<c r="${ref}"${style} t="inlineStr"><is><t xml:space="preserve">${esc(cell.text)}</t></is></c>`;
          return "";
        })
        .join("");
      return `<row r="${r + 1}">${xml}</row>`;
    })
    .join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols>${cols}</cols><sheetData>${body}</sheetData></worksheet>`;
}

const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="4"><numFmt numFmtId="164" formatCode="#,##0;(#,##0)"/><numFmt numFmtId="165" formatCode="0.00&quot;x&quot;"/><numFmt numFmtId="166" formatCode="&quot;(&quot;#,##0&quot;)&quot;;&quot;(&quot;#,##0&quot;)&quot;;0"/><numFmt numFmtId="167" formatCode="0.0#&quot;%&quot;"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="8"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="164" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/><xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="165" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/><xf numFmtId="166" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="167" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs></styleSheet>`;

const t = (text: string, style?: Style): Cell => (style ? { text, style } : { text });
const n = (number: number | null, style: Style): Cell => (number === null ? { text: "n/a" } : { number, style });

function amountCell(row: SpreadRow, index: number): Cell {
  const style = STYLE_OF[row.as][row.total ? 1 : 0];
  return n(row.amounts[index] ?? null, style);
}

/** The Spread sheet. Calculated rows are formulas that point at the rows they are worked out from. */
function spreadRows(model: PackageModel): Cell[][] {
  const years = model.years;
  const rows: Cell[][] = [
    [t(model.businessName, 1)],
    [t("Three-year spread with sources")],
    [],
    [t("Item", 1), t("Source", 1), ...years.map((y) => t(String(y), 1)), t("Typed or changed by the borrower", 1)],
  ];
  // First pass: where each named row will land, so formulas can point forwards or backwards.
  const at = new Map<string, number>();
  let line = rows.length;
  for (const section of model.sections) {
    line += 2; // a blank row and the section heading
    for (const row of section.rows) {
      line += 1;
      if (row.key) at.set(row.key, line);
    }
  }
  for (const section of model.sections) {
    rows.push([]);
    rows.push([t(section.title, 1), t(section.from)]);
    for (const row of section.rows) {
      const cells: Cell[] = [t(row.label, row.total ? 1 : undefined), t(row.source)];
      years.forEach((_, i) => {
        const cell = amountCell(row, i);
        if (row.formula && cell.number !== undefined) {
          const col = column(2 + i);
          const refs = [...row.formula.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!);
          if (refs.every((key) => at.has(key))) cell.formula = row.formula.replace(/\{(\w+)\}/g, (_, key: string) => `${col}${at.get(key)}`);
        }
        cells.push(cell);
      });
      const changedYears = years.filter((_, i) => row.changed?.[i]);
      if (changedYears.length > 0) cells.push(t(changedYears.join(", ")));
      rows.push(cells);
    }
  }
  rows.push([], [t("Living costs and any other business's figures were typed in by the borrower, not read from a tax return.")], [t(model.footer)]);
  return rows;
}

export function packageXlsx(model: PackageModel): Uint8Array {
  const years = model.years;
  const summary: Cell[][] = [
    [t("Loan request summary", 1)],
    [t(model.businessName, 1)],
    [t(`Prepared ${model.prepared}`)],
    [],
    [t("Amount requested"), n(model.request.amount, 2)],
    [t("Rate, assumed"), n(model.request.ratePercent, 7)],
    [t("Term, years"), { number: model.request.termYears }],
    // The payment is a formula, so changing the amount, rate or term above updates it.
    [t("Monthly payment"), { formula: "IF(B6=0,B5/(B7*12),B5*(B6/1200)/(1-(1+B6/1200)^(-B7*12)))", number: model.request.monthlyPayment, style: 2 }],
    [t("Purpose"), t(model.request.purpose)],
    [],
    [t(`Debt service coverage, ${model.headline.year}`), n(model.headline.businessCoverage, 4)],
    [t(`Global coverage, ${model.headline.year}`), n(model.headline.globalCoverage, 4)],
    [t(`Cash available for debt payments, ${model.headline.year}`), n(model.headline.cashAvailable, 2)],
    [t("SBA minimum coverage"), n(model.minimums.business, 4)],
    [t("SBA minimum global coverage"), n(model.minimums.global, 4)],
    [],
    [t("Three years at a glance", 1), ...years.map((y) => t(String(y), 1))],
    ...model.glance.map((row) => [t(row.label, row.total ? 1 : undefined), ...years.map((_, i) => amountCell(row, i))]),
    [],
    [t("Points to raise with your lender", 1)],
    ...(model.points.length === 0 ? [[t("Nothing in these numbers stands out.")]] : model.points.map((p) => [t(p)])),
    [],
    [t(model.footer)],
  ];

  const loans: Cell[][] = [
    [t("Loans after closing", 1)],
    [],
    [t("Loan", 1), t("Whose", 1), t("Payment a month", 1), t("After closing", 1)],
    ...model.loans.map((loan) => [t(loan.name), t(loan.whose), n(loan.monthlyPayment, 2), t(loan.after)]),
  ];

  const notes: Cell[][] = [[t("This year so far", 1)]];
  if (model.soFar) {
    notes.push([t(`From the borrower's own bookkeeping${model.soFar.through === "" ? "" : `, through ${model.soFar.through}`}. Not read from a tax return.`)]);
    for (const row of model.soFar.rows) notes.push([t(row.label), n(row.amount, 2)]);
  } else notes.push([t("Not entered. A lender will ask for an interim statement no more than 120 days old.")]);
  if (model.otherBusiness) {
    notes.push([], [t("Another business the owner holds", 1)], [t("Name"), t(model.otherBusiness.name)], [t("Cash for debt payments, a year"), n(model.otherBusiness.cashAvailable, 2)], [t("Debt payments, a year"), n(model.otherBusiness.debtAnnualPayments, 2)]);
  }
  notes.push([], [t("Figures typed or changed by the borrower", 1)]);
  if (model.changedByBorrower.length === 0) notes.push([t("None. Every figure from a return is shown as filed.")]);
  for (const lineText of model.changedByBorrower) notes.push([t(lineText)]);
  notes.push([], [t("The lending rules used", 1)], [t("Rule", 1), t("Value", 1), t("Source", 1), t("Checked", 1)]);
  for (const rule of model.rules) notes.push([t(rule.what), t(rule.value), t(rule.source), t(rule.checkedOn)]);
  notes.push([t(`${model.minimums.bankTarget.toFixed(2)}x is a common bank target, not an SBA rule. Each lender sets its own.`)]);

  const sheets: Array<{ name: string; xml: string }> = [
    { name: "Summary", xml: sheetXml(summary, [44, 16, 16, 16]) },
    { name: "Spread", xml: sheetXml(spreadRows(model), [38, 30, ...years.map(() => 14), 30]) },
    { name: "Loans", xml: sheetXml(loans, [36, 14, 18, 28]) },
    { name: "Notes", xml: sheetXml(notes, [60, 18, 60, 14]) },
  ];

  const files: Record<string, Uint8Array> = {
    "[Content_Types].xml": strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`,
    ),
    "_rels/.rels": strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    ),
    "xl/workbook.xml": strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((s, i) => `<sheet name="${s.name}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets><calcPr fullCalcOnLoad="1"/></workbook>`,
    ),
    "xl/_rels/workbook.xml.rels": strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    ),
    "xl/styles.xml": strToU8(STYLES),
  };
  sheets.forEach((s, i) => {
    files[`xl/worksheets/sheet${i + 1}.xml`] = strToU8(s.xml);
  });
  return zipSync(files, { level: 6 });
}
