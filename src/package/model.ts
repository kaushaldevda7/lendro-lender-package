/**
 * The full package as plain data: everything the PDF and the Excel file show, worked out once.
 * Both files are drawn from this, so they cannot disagree with each other or with the Results step.
 */

import type { CheckInputs, CheckResult } from "../engine/check";
import { THRESHOLDS } from "../engine/thresholds";
import type { LoanForm } from "../app/loanForm";
import { lenderQuestions } from "../app/questions";
import { cashAvailable, isChanged, ownerWages, typedAmount, valueOf, type Changes, type Review, type RowId } from "../app/review";

/** One cell of the spread: a number, or null when there is none. */
export type Amount = number | null;

export interface SpreadRow {
  label: string;
  /** Where the figures come from: a form line, "Calculated", "From the request" or "Entered by the borrower". */
  source: string;
  /** One amount for each year, oldest first. */
  amounts: Amount[];
  /** How the amounts are shown. */
  as: "money" | "minus" | "times";
  /** A total line, shown in bold. */
  total?: boolean;
  /** True for each year whose figure was typed or changed by the borrower. */
  changed?: boolean[];
  /** Names this row so the Excel file can write a formula that points at it. */
  key?: string;
  /** For a calculated row: the Excel formula, with other rows named in braces, such as "{income}+{depreciation}". */
  formula?: string;
}

export interface SpreadSection {
  title: string;
  from: string;
  rows: SpreadRow[];
}

export interface PackageLoan {
  name: string;
  monthlyPayment: number;
  after: "New" | "Continues" | "Paid off by the new loan";
  whose: "Business" | "Household";
}

export interface PackageModel {
  businessName: string;
  /** Such as "December 2026". */
  prepared: string;
  years: number[];
  request: { amount: number; ratePercent: number; termYears: number; monthlyPayment: number; annualPayments: number; purpose: string };
  headline: { year: number; businessCoverage: Amount; globalCoverage: Amount; cashAvailable: number };
  minimums: { business: number; global: number; bankTarget: number };
  glance: SpreadRow[];
  sections: SpreadSection[];
  loans: PackageLoan[];
  points: string[];
  /** This year so far, from the borrower's bookkeeping. Null when nothing was entered. */
  soFar: { through: string; rows: Array<{ label: string; amount: number }> } | null;
  otherBusiness: { name: string; cashAvailable: number; debtAnnualPayments: number } | null;
  /** In plain words, each figure the borrower typed or changed. Empty when none. */
  changedByBorrower: string[];
  /** Where each lending rule comes from. */
  rules: Array<{ what: string; value: string; source: string; checkedOn: string }>;
  footer: string;
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "Form 1120-S (2025), page 1, line 14" -> "Line 14". */
function lineOf(where: string): string {
  const line = /, line (\S+)$/.exec(where);
  if (line) return `Line ${line[1]}`;
  if (/liability lines added together/.test(where)) return "Liability lines added up";
  if (/total assets/.test(where)) return "Total assets line";
  return where === "" ? "Entered by the borrower" : where;
}

export function buildPackage(args: {
  review: Review;
  changes: Changes;
  form: LoanForm;
  inputs: CheckInputs;
  result: CheckResult;
  today: Date;
}): PackageModel {
  const { review, changes, form, inputs, result, today } = args;
  const years = review.years;
  const newest = years[years.length - 1]!;
  const kind = review.businessKind!;
  const value = (id: RowId, year: number): Amount => valueOf(review, changes, id, year);
  const byYear = new Map(result.years.map((y) => [y.year, y]));
  const has = (id: RowId) => review.rows.some((r) => r.id === id);

  const fromReturn = (id: RowId, label: string, as: SpreadRow["as"] = "money", key?: string): SpreadRow => {
    const row = review.rows.find((r) => r.id === id)!;
    const newestWhere = [...years].reverse().map((y) => row.cells[y]?.where ?? "").find((w) => w !== "") ?? "";
    const out: SpreadRow = {
      label,
      source: lineOf(newestWhere),
      amounts: years.map((y) => value(id, y)),
      as,
      changed: years.map((y) => isChanged(changes, id, y) || (row.cells[y]?.amount == null && value(id, y) !== null && !row.emptyMeansNone)),
    };
    if (key) out.key = key;
    return out;
  };

  const formOf = (id: RowId) => review.rows.find((r) => r.id === id)?.from ?? "";
  const incomeLabel = kind === "C corporation" ? "Taxable income before loss deduction" : kind === "sole proprietor" ? "Net profit" : "Ordinary business income";
  const wagesLabel = kind === "sole proprietor" ? "Household wages" : kind === "partnership" ? "Guaranteed payments to partners" : "Owner wages";
  const wagesId: RowId = kind === "sole proprietor" ? "wages" : "officerCompensation";

  const cash = years.map((y) => cashAvailable(review, changes, y)!);
  const newLoan = years.map(() => result.newLoanAnnualPayments);
  const keptBusiness = inputs.continuingBusinessDebtAnnualPayments;
  const household = inputs.householdDebtAnnualPayments;
  const otherDebt = inputs.otherBusiness?.debtAnnualPayments ?? 0;
  const otherCash = inputs.otherBusiness?.cashAvailable ?? 0;
  const allPayments = result.newLoanAnnualPayments + keptBusiness + household + otherDebt;
  const coverage = years.map((y) => byYear.get(y)!.businessCoverage);
  const global = years.map((y) => byYear.get(y)!.globalCoverage);
  const wages = years.map((y) => Math.max(0, ownerWages(review, changes, y) ?? 0));
  const tax = years.map((y) => Math.max(0, value("personalTax", y) ?? 0));
  const globalCash = years.map((_, i) => cash[i]! + wages[i]! - tax[i]! - inputs.livingCosts + otherCash);

  // Income
  const income: SpreadRow[] = [];
  if (has("grossReceipts")) income.push(fromReturn("grossReceipts", "Gross receipts"));
  if (kind !== "sole proprietor") income.push(fromReturn("officerCompensation", kind === "partnership" ? "Guaranteed payments to partners" : "Officer compensation"));
  if (kind === "sole proprietor") {
    income.push(fromReturn("mortgageInterest", "Mortgage interest"), fromReturn("otherInterest", "Other interest"));
  } else income.push(fromReturn("interest", "Interest expense"));
  income.push(fromReturn("depreciation", "Depreciation"), fromReturn("businessIncome", incomeLabel));
  if (kind === "C corporation") income.push(fromReturn("corporateTax", "The corporation's income tax"));

  // Cash flow
  const flow: SpreadRow[] = [
    { ...fromReturn("businessIncome", incomeLabel), key: "income" },
    { ...fromReturn("depreciation", "Add back depreciation"), key: "depreciation" },
  ];
  if (kind === "sole proprietor") {
    flow.push({ ...fromReturn("mortgageInterest", "Add back mortgage interest"), key: "interest1" }, { ...fromReturn("otherInterest", "Add back other interest"), key: "interest2" });
  } else flow.push({ ...fromReturn("interest", "Add back interest"), key: "interest1" });
  if (kind === "C corporation") flow.push({ ...fromReturn("corporateTax", "Less the corporation's income tax", "minus"), key: "corporateTax" });
  const cashFormula = `{income}+{depreciation}+{interest1}${kind === "sole proprietor" ? "+{interest2}" : ""}${kind === "C corporation" ? "-{corporateTax}" : ""}`;
  flow.push({ label: "Cash available for debt payments", source: "Calculated", amounts: cash, as: "money", total: true, key: "cash", formula: cashFormula });
  flow.push({ label: "New loan payments", source: "From the request", amounts: newLoan, as: "money", key: "newLoan" });
  if (keptBusiness > 0) flow.push({ label: "Business loans that stay in place", source: "Entered by the borrower", amounts: years.map(() => keptBusiness), as: "money", key: "keptBusiness" });
  flow.push({ label: "Debt service coverage", source: "Calculated", amounts: coverage, as: "times", total: true, key: "coverage", formula: keptBusiness > 0 ? "{cash}/({newLoan}+{keptBusiness})" : "{cash}/{newLoan}" });

  // Balance sheet
  const sheet: SpreadRow[] = [];
  let debtToWorth: Amount[] = years.map(() => null);
  if (has("totalAssets") && has("totalLiabilities")) {
    const assets = years.map((y) => value("totalAssets", y));
    const liabilities = years.map((y) => value("totalLiabilities", y));
    const equity = years.map((_, i) => (assets[i] == null || liabilities[i] == null ? null : assets[i]! - liabilities[i]!));
    debtToWorth = years.map((_, i) => (equity[i] == null || equity[i]! <= 0 ? null : liabilities[i]! / equity[i]!));
    sheet.push(
      { ...fromReturn("totalAssets", "Total assets"), key: "assets" },
      { ...fromReturn("totalLiabilities", "Total liabilities"), key: "liabilities" },
      { label: "Equity", source: "Calculated", amounts: equity, as: "money", key: "equity", formula: "{assets}-{liabilities}" },
      { label: "Debt to worth", source: "Calculated", amounts: debtToWorth, as: "times", total: true, key: "debtToWorth", formula: "{liabilities}/{equity}" },
    );
  }

  // Business and owner together
  const together: SpreadRow[] = [
    { label: "Cash available from the business", source: "Calculated above", amounts: cash, as: "money", key: "cash2", formula: "{cash}" },
    // The owners' wages are read from the business return for a corporation or partnership, so the form is named here.
    { ...fromReturn(wagesId, wagesLabel), source: kind === "sole proprietor" ? fromReturn(wagesId, wagesLabel).source : `${formOf(wagesId)}, ${fromReturn(wagesId, wagesLabel).source.toLowerCase()}`, amounts: wages, key: "wages" },
    { ...fromReturn("personalTax", "Personal income tax", "minus"), amounts: tax, key: "tax" },
    { label: "Living costs*", source: "Entered by the borrower", amounts: years.map(() => inputs.livingCosts), as: "minus", key: "living" },
  ];
  if (inputs.otherBusiness) together.push({ label: "Cash from the other business*", source: "Entered by the borrower", amounts: years.map(() => otherCash), as: "money", key: "otherCash" });
  together.push({ label: "Global cash available", source: "Calculated", amounts: globalCash, as: "money", total: true, key: "globalCash", formula: `{cash2}+{wages}-{tax}-{living}${inputs.otherBusiness ? "+{otherCash}" : ""}` });
  together.push({ label: "All yearly debt payments", source: "From the request", amounts: years.map(() => allPayments), as: "money", key: "allPayments" });
  together.push({ label: "Global coverage", source: "Calculated", amounts: global, as: "times", total: true, key: "global", formula: "{globalCash}/{allPayments}" });

  const sections: SpreadSection[] = [
    { title: "Income", from: formOf("businessIncome") + (kind === "sole proprietor" ? "" : ", page 1"), rows: income },
    { title: "Cash flow", from: "Calculated from the lines above", rows: flow },
  ];
  if (sheet.length > 0) sections.push({ title: "Balance sheet", from: `${formOf("businessIncome")}, Schedule L, end of year`, rows: sheet });
  sections.push({ title: "Business and owner together", from: "Form 1040", rows: together });

  const glance: SpreadRow[] = [];
  if (has("grossReceipts")) glance.push({ label: "Gross receipts", source: "", amounts: years.map((y) => value("grossReceipts", y)), as: "money" });
  glance.push(
    { label: "Cash available for debt payments", source: "", amounts: cash, as: "money" },
    { label: "New loan payments", source: "", amounts: newLoan, as: "money" },
    { label: "Debt service coverage", source: "", amounts: coverage, as: "times", total: true },
    { label: "Global coverage", source: "", amounts: global, as: "times", total: true },
  );
  if (sheet.length > 0) glance.push({ label: "Debt to worth", source: "", amounts: debtToWorth, as: "times" });

  const loans: PackageLoan[] = [{ name: "New loan, this request", monthlyPayment: result.newLoanMonthlyPayment, after: "New", whose: "Business" }];
  const listed = form.loans
    .map((loan) => ({ loan, pay: typedAmount(loan.pay) }))
    .filter((l): l is { loan: (typeof form.loans)[number]; pay: number } => typeof l.pay === "number" && l.pay > 0);
  for (const { loan, pay } of [...listed.filter((l) => !l.loan.paidOff), ...listed.filter((l) => l.loan.paidOff)]) {
    loans.push({ name: loan.name.trim() || "Loan", monthlyPayment: pay, after: loan.paidOff ? "Paid off by the new loan" : "Continues", whose: loan.business ? "Business" : "Household" });
  }

  const soFarRows: Array<{ label: string; amount: number }> = [];
  const add = (label: string, text: string) => {
    const amount = typedAmount(text);
    if (typeof amount === "number") soFarRows.push({ label, amount });
  };
  add("Sales", form.soFar.sales);
  add("Profit before tax", form.soFar.profit);
  add("Depreciation", form.soFar.depreciation);
  add("Interest paid", form.soFar.interest);
  add("Everything the business owns", form.soFar.owns);
  add("Everything the business owes", form.soFar.owes);

  const changedByBorrower: string[] = [];
  for (const row of review.rows) {
    for (const year of years) {
      const read = row.cells[year]?.amount ?? null;
      const now = value(row.id, year);
      if (isChanged(changes, row.id, year) && now !== null) {
        changedByBorrower.push(
          read === null
            ? `${row.label}, ${year}: ${Math.round(now).toLocaleString("en-US")} was typed in by the borrower. It was not read from a return.`
            : `${row.label}, ${year}: the return shows ${Math.round(read).toLocaleString("en-US")}. The borrower changed it to ${Math.round(now).toLocaleString("en-US")}.`,
        );
      }
    }
  }

  const rule = (t: { value: number; what: string; source: string; checkedOn: string }, shown: string) => ({ what: t.what, value: shown, source: t.source, checkedOn: t.checkedOn });
  const x = (v: number) => `${v.toFixed(2)}x`;

  return {
    businessName: form.businessName.trim() || "Business name not entered",
    prepared: `${MONTHS[today.getMonth()]} ${today.getFullYear()}`,
    years,
    request: {
      amount: inputs.loan.amount,
      ratePercent: inputs.loan.annualRatePercent,
      termYears: inputs.loan.termYears,
      monthlyPayment: result.newLoanMonthlyPayment,
      annualPayments: result.newLoanAnnualPayments,
      purpose: form.purpose.trim(),
    },
    headline: { year: newest, businessCoverage: coverage[coverage.length - 1]!, globalCoverage: global[global.length - 1]!, cashAvailable: cash[cash.length - 1]! },
    minimums: { business: result.sbaMinimum, global: THRESHOLDS.sbaGlobalMinimumCoverage.value, bankTarget: result.bankTarget },
    glance,
    sections,
    loans,
    // The last question is about figures the borrower changed. The package lists those one by one instead.
    points: lenderQuestions(review, changes, result).filter((q) => !/typed or changed by you/.test(q)),
    soFar: soFarRows.length > 0 ? { through: form.soFar.through.trim(), rows: soFarRows } : null,
    otherBusiness: inputs.otherBusiness ? { name: form.other.name.trim() || "Other business", ...inputs.otherBusiness } : null,
    changedByBorrower,
    rules: [
      rule(result.sbaMinimum === THRESHOLDS.sbaSmallLoanMinimumCoverage.value ? THRESHOLDS.sbaSmallLoanMinimumCoverage : THRESHOLDS.sbaStandardMinimumCoverage, x(result.sbaMinimum)),
      rule(THRESHOLDS.sbaGlobalMinimumCoverage, x(THRESHOLDS.sbaGlobalMinimumCoverage.value)),
    ],
    footer: "Prepared by the borrower with Lendro, from tax returns as filed. Lendro does not verify documents or give lending advice.",
  };
}

/** How a spread amount is written: 1,412,600, (36,500), 1.60x, or a dash when there is none. */
export function shown(amount: Amount, as: SpreadRow["as"]): string {
  if (amount === null) return "–";
  if (as === "times") return `${amount.toFixed(2)}x`;
  const whole = Math.round(Math.abs(amount)).toLocaleString("en-US");
  if (as === "minus") return amount === 0 ? "0" : `(${whole})`;
  return amount < 0 ? `(${whole})` : whole;
}
