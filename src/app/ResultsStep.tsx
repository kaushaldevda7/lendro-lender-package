/**
 * Step 4, Results: the coverage figures for the loan, the working behind them, and what a lender is likely to ask.
 * The loan can be changed here and everything updates.
 */

import type { CheckResult } from "../engine/check";
import { checkInputs, loanProblems, paymentsKept, type LoanForm } from "./loanForm";
import { coverageStatus, lenderQuestions, shortDollars } from "./questions";
import { cashAvailable, money, ownerWages, valueOf, yearFigures, type Changes, type Review } from "./review";
import { runCheck } from "../engine/check";
import { useState } from "preact/hooks";
import type { RefundAnswer, Unlock } from "./held";
import { BACK, CARD, Field, PRIMARY, Problems, SECONDARY } from "./ui";

const LINK =
  "min-height: 44px; padding: 0 8px; background: transparent; border: 0; color: #46515F; font: 500 14px Inter, system-ui, sans-serif; text-decoration: underline; cursor: pointer";

const x = (value: number | null) => (value === null ? "n/a" : `${value.toFixed(2)}x`);
const minus = (amount: number) => (amount === 0 ? "0" : `(${money(amount)})`);
const TONE = { good: "#0B6B4F", warn: "#5C4300", bad: "#8A1C1C", none: "#46515F" } as const;

function Table(props: { title: string; years: number[]; rows: Array<{ label: string; cells: string[]; total?: boolean }> }) {
  return (
    // Drawn with flexible rows so it folds on a phone, and named as a table so a screen reader says the year with each figure.
    <div role="table" aria-label={props.title} style={`${CARD}; overflow: hidden`}>
      <div role="row" style="display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; padding: 12px 20px; border-bottom: 1px solid #E3E6EA; background: #F6F7F8; font-size: 13px; font-weight: 700">
        <span role="columnheader" style="flex: 1 1 200px">{props.title}</span>
        <span role="presentation" style="display: flex; gap: 4px; margin-left: auto">
          {props.years.map((year) => (
            <span key={year} role="columnheader" class="num cell" style="flex: 0 0 88px; text-align: right; color: #46515F">{year}</span>
          ))}
        </span>
      </div>
      {props.rows.map((row) => (
        <div key={row.label} role="row" style={`display: flex; flex-wrap: wrap; align-items: center; gap: 2px 12px; padding: 10px 20px; border-bottom: 1px solid #EEF0F2; font-size: 15px; font-weight: ${row.total ? 700 : 400}; background: ${row.total ? "#F6F7F8" : "#FFFFFF"}`}>
          <span role="rowheader" style="flex: 1 1 200px; min-width: 0">{row.label}</span>
          <span role="presentation" style="display: flex; gap: 4px; margin-left: auto">
            {row.cells.map((cell, i) => (
              <span key={i} role="cell" class="num cell" style="flex: 0 0 88px; text-align: right">{cell}</span>
            ))}
          </span>
        </div>
      ))}
    </div>
  );
}

/** Hands a file made in this page to the browser to save. Nothing is sent anywhere. */
function save(bytes: Uint8Array, name: string, type: string) {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function ResultsStep(props: {
  review: Review;
  changes: Changes;
  form: LoanForm;
  setForm: (form: LoanForm) => void;
  /** True when every file is one of Lendro's made-up samples. Only then can the sample package be downloaded. */
  sampleOnly: boolean;
  /** The check as a small file's text, for "Save this check". */
  savedText: () => string;
  /** Where the payment stands: null when the user has not come back from the payment page. */
  unlock: Unlock | null;
  /** True while the user's numbers are held in this browser. */
  isHeld: boolean;
  onDeleteHeld: () => void;
  /** Sends the payment back to the card. On success the package locks again. */
  onRefund: () => Promise<RefundAnswer>;
  /** Holds the numbers in this browser and goes to Stripe's payment page. */
  onPay: () => void;
  onBack: () => void;
}) {
  const { review, changes, form, setForm } = props;
  const [making, setMaking] = useState(false);
  const years = yearFigures(review, changes);
  const inputs = years ? checkInputs(form, years) : null;
  const result: CheckResult | null = inputs ? runCheck(inputs) : null;
  const shown = [...review.years];
  const newest = shown[shown.length - 1];

  const loanBox = (
    <div style={`${CARD}; padding: 20px 24px; display: flex; flex-direction: column; gap: 12px`}>
      <div style="display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 12px">
        <span style="font-size: 16px; font-weight: 700">Your loan</span>
        <span style="font-size: 14px; color: #46515F">Change it and the results update.</span>
      </div>
      <div style="display: flex; flex-wrap: wrap; align-items: flex-end; gap: 16px">
        <Field label="Amount" before="$" value={form.amount} onInput={(v) => setForm({ ...form, amount: v })} width="200px" />
        <Field label="Rate" after="%" value={form.rate} onInput={(v) => setForm({ ...form, rate: v })} width="110px" />
        <Field label="Term" after="years" value={form.term} onInput={(v) => setForm({ ...form, term: v })} width="110px" />
        {result && (
          <div class="num" style="flex: 1 1 160px; padding-bottom: 12px; font-size: 15px; color: #46515F">
            Payment: <strong style="color: #0F1B2D">${money(result.newLoanMonthlyPayment)} a month</strong>
          </div>
        )}
      </div>
    </div>
  );

  if (!result || !inputs || newest === undefined) {
    return (
      <main style="max-width: 1120px; margin: 0 auto; padding: 48px 32px; display: flex; flex-direction: column; gap: 24px">
        <h1 style="margin: 0; font-size: 32px; font-weight: 700; letter-spacing: -0.02em">Your results</h1>
        {loanBox}
        <Problems list={years ? loanProblems(form) : ["Some numbers are still missing on the Review step."]} />
        <div>
          <button type="button" onClick={props.onBack} style={BACK}>Back to the loan</button>
        </div>
      </main>
    );
  }

  const byYear = new Map(result.years.map((y) => [y.year, y]));
  const status = coverageStatus(result);
  const latest = result.years[0]!;
  const payments = result.newLoanAnnualPayments + inputs.continuingBusinessDebtAnnualPayments;
  const allPayments = payments + inputs.householdDebtAnnualPayments + (inputs.otherBusiness?.debtAnnualPayments ?? 0);
  const cash = (year: number) => cashAvailable(review, changes, year)!;
  const v = (id: Parameters<typeof valueOf>[2], year: number) => valueOf(review, changes, id, year) ?? 0;
  const each = (cell: (year: number) => string) => shown.map(cell);
  const kind = review.businessKind;

  const business: Array<{ label: string; cells: string[]; total?: boolean }> = [
    { label: kind === "S corporation" || kind === "partnership" ? "Ordinary business income" : kind === "C corporation" ? "Taxable income before loss deduction" : "Net profit", cells: each((y) => money(v("businessIncome", y))) },
    { label: "Depreciation added back", cells: each((y) => money(v("depreciation", y))) },
    { label: "Interest added back", cells: each((y) => money(kind === "sole proprietor" ? v("mortgageInterest", y) + v("otherInterest", y) : v("interest", y))) },
  ];
  if (kind === "C corporation") business.push({ label: "The corporation's income tax", cells: each((y) => minus(v("corporateTax", y))) });
  business.push({ label: "Cash available for debt payments", cells: each((y) => money(cash(y))), total: true });
  business.push({ label: "New loan payments", cells: each(() => money(result.newLoanAnnualPayments)) });
  if (inputs.continuingBusinessDebtAnnualPayments > 0) {
    business.push({ label: "Business loans that stay in place", cells: each(() => money(inputs.continuingBusinessDebtAnnualPayments)) });
  }
  business.push({ label: "Debt service coverage", cells: each((y) => x(byYear.get(y)!.businessCoverage)), total: true });

  const household: Array<{ label: string; cells: string[]; total?: boolean }> = [
    { label: "Cash available from the business", cells: each((y) => money(cash(y))) },
    { label: kind === "sole proprietor" ? "Household wages" : kind === "partnership" ? "Guaranteed payments to partners" : "Owner wages", cells: each((y) => money(ownerWages(review, changes, y) ?? 0)) },
    { label: "Personal income tax", cells: each((y) => minus(v("personalTax", y))) },
    { label: "Living costs, your estimate", cells: each(() => minus(inputs.livingCosts)) },
  ];
  if (inputs.otherBusiness) household.push({ label: "Cash from your other business", cells: each(() => money(inputs.otherBusiness!.cashAvailable)) });
  household.push({
    label: "Global cash available",
    cells: each((y) => money(cash(y) + Math.max(0, ownerWages(review, changes, y) ?? 0) - Math.max(0, v("personalTax", y)) - inputs.livingCosts + (inputs.otherBusiness?.cashAvailable ?? 0))),
    total: true,
  });
  household.push({ label: "All yearly debt payments", cells: each(() => money(allPayments)) });
  household.push({ label: "Global coverage", cells: each((y) => x(byYear.get(y)!.globalCoverage)), total: true });

  const questions = lenderQuestions(review, changes, result);

  const paid = props.unlock === "paid";
  const [refund, setRefund] = useState<"closed" | "asking" | "sending" | "try again" | "not set up" | "not possible">("closed");
  const download = async (kind: "pdf" | "xlsx") => {
    setMaking(true);
    try {
      // The package code is loaded only when it is asked for.
      const { buildPackage } = await import("../package/model");
      const model = buildPackage({ review, changes, form, inputs, result, today: new Date() });
      const name = paid ? `Lendro package${form.businessName.trim() === "" ? "" : ` - ${form.businessName.trim().replace(/[^\w .-]+/g, " ").slice(0, 60)}`}` : "Lendro sample package";
      if (kind === "pdf") {
        const { packagePdf } = await import("../package/pdf");
        save(await packagePdf(model), `${name}.pdf`, "application/pdf");
      } else {
        const { packageXlsx } = await import("../package/xlsx");
        save(packageXlsx(model), `${name}.xlsx`, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
      }
      // As the plan says: once a paid package is downloaded, the numbers held in this browser for the payment are cleared.
      if (paid) props.onDeleteHeld();
    } finally {
      setMaking(false);
    }
  };
  const tile = `${CARD}; flex: 1 1 240px; min-width: 0; padding: 20px 24px; display: flex; flex-direction: column; gap: 6px`;

  return (
    <main style="max-width: 1120px; margin: 0 auto; padding: 48px 32px; display: flex; flex-direction: column; gap: 24px">
      <div style="display: flex; flex-direction: column; gap: 8px">
        <h1 style="margin: 0; font-size: 32px; font-weight: 700; letter-spacing: -0.02em">Your results</h1>
        <p style="margin: 0; font-size: 16px; line-height: 1.5; color: #46515F">From the {shown.join(", ").replace(/, (\d+)$/, shown.length > 1 ? " and $1" : ", $1")} {shown.length === 1 ? "return" : "returns"}.</p>
      </div>

      {loanBox}

      <div style="display: flex; flex-wrap: wrap; gap: 16px">
        <div style={tile}>
          <div style="font-size: 14px; font-weight: 600; color: #46515F">Debt service coverage, {latest.year}</div>
          <div class="num" style="font-size: 44px; font-weight: 700; letter-spacing: -0.02em">{x(latest.businessCoverage)}</div>
          <div style={`font-size: 14px; line-height: 1.4; font-weight: 600; color: ${TONE[status.tone]}`}>{status.text}</div>
        </div>
        <div style={tile}>
          <div style="font-size: 14px; font-weight: 600; color: #46515F">Global coverage, {latest.year}</div>
          <div class="num" style="font-size: 44px; font-weight: 700; letter-spacing: -0.02em">{x(latest.globalCoverage)}</div>
          <div style="font-size: 14px; line-height: 1.4; color: #46515F">
            Business and owner together.{latest.globalMeetsSbaMinimum === null ? "" : latest.globalMeetsSbaMinimum ? " Above the SBA minimum of 1.00x." : " Below the SBA minimum of 1.00x."}
          </div>
        </div>
        <div style={tile}>
          <div style="font-size: 14px; font-weight: 600; color: #46515F">Largest loan at {x(result.bankTarget)}</div>
          <div class="num" style="font-size: 44px; font-weight: 700; letter-spacing: -0.02em">{shortDollars(result.largestLoan.atBankTarget)}</div>
          <div class="num" style="font-size: 14px; line-height: 1.4; color: #46515F">At the SBA minimum: {shortDollars(result.largestLoan.atSbaMinimum)}</div>
        </div>
      </div>

      <Table title="Business cash flow" years={shown} rows={business} />
      <Table title="Business and owner together" years={shown} rows={household} />

      <div style={`${CARD}; padding: 24px; display: flex; flex-direction: column; gap: 12px`}>
        <h2 style="margin: 0; font-size: 20px; font-weight: 700; letter-spacing: -0.01em">What a lender is likely to ask</h2>
        {questions.length === 0 ? (
          <p style="margin: 0; font-size: 15px; line-height: 1.5; color: #46515F">Nothing in these numbers stands out.</p>
        ) : (
          <ul style="margin: 0; padding-left: 20px; display: flex; flex-direction: column; gap: 8px; font-size: 15px; line-height: 1.5">
            {questions.map((q) => (
              <li key={q}>{q}</li>
            ))}
          </ul>
        )}
      </div>

      <div style={`${CARD}; padding: 24px; display: flex; flex-direction: column; gap: 12px; ${paid ? "border-color: #0B6B4F" : ""}`}>
        <h2 style="margin: 0; font-size: 20px; font-weight: 700; letter-spacing: -0.01em">Full package</h2>
        {paid ? (
          <>
            <p role="status" style="margin: 0; font-size: 15px; line-height: 1.5; font-weight: 600; color: #0B6B4F">Your payment is confirmed. Your package is ready.</p>
            <div style="display: flex; flex-wrap: wrap; gap: 12px">
              <button type="button" disabled={making} onClick={() => void download("pdf")} style={PRIMARY}>Download the PDF</button>
              <button type="button" disabled={making} onClick={() => void download("xlsx")} style={PRIMARY}>Download the Excel file</button>
            </div>
            <p style="margin: 0; font-size: 13px; line-height: 1.5; color: #5B6675">
              Made on this computer. The link you came back with keeps working for 30 days: keep it, and use "Save this check" below so you can make the package again.
            </p>
            {refund === "closed" ? (
              <div>
                <button type="button" onClick={() => setRefund("asking")} style={LINK}>Get a refund</button>
              </div>
            ) : (
              <div style="display: flex; flex-direction: column; gap: 12px; padding: 16px; background: #F6F7F8; border-radius: 8px">
                <p style="margin: 0; font-size: 15px; line-height: 1.5">
                  Your $129 goes back to the card you paid with. The downloads on this page stop working.
                </p>
                {refund === "try again" && <p role="status" style="margin: 0; font-size: 15px; font-weight: 600; color: #5C4300">The refund could not be sent just now. Try again in a minute.</p>}
                {refund === "not set up" && <p role="status" style="margin: 0; font-size: 15px; font-weight: 600; color: #5C4300">Refunds from this page are not switched on yet. Write to hello@lendro.ai and we will send it back.</p>}
                {refund === "not possible" && <p role="status" style="margin: 0; font-size: 15px; font-weight: 600; color: #5C4300">This payment cannot be refunded from this page. Write to hello@lendro.ai.</p>}
                <div style="display: flex; flex-wrap: wrap; gap: 12px">
                  <button
                    type="button"
                    disabled={refund === "sending"}
                    onClick={() => {
                      setRefund("sending");
                      void props.onRefund().then((answer) => setRefund(answer === "refunded" ? "closed" : answer));
                    }}
                    style={SECONDARY}
                  >
                    {refund === "sending" ? "Sending your refund…" : "Refund my $129"}
                  </button>
                  <button type="button" disabled={refund === "sending"} onClick={() => setRefund("closed")} style={LINK}>Keep the package</button>
                </div>
              </div>
            )}
          </>
        ) : (
          <>
            <p style="margin: 0; font-size: 15px; line-height: 1.5; color: #46515F">
              Your file, in the format lenders use: a PDF and an Excel file with a source line for every figure. $129, one payment.
            </p>
            {props.unlock === "checking" && <p role="status" style="margin: 0; font-size: 15px; font-weight: 600">Checking your payment…</p>}
            {props.unlock === "refunded" && <p role="status" style="margin: 0; font-size: 15px; line-height: 1.5; font-weight: 600; color: #0B6B4F">Your $129 refund has been sent to the card you paid with. Banks usually show it within 5 to 10 business days.</p>}
            {props.unlock === "not paid" && <p role="status" style="margin: 0; font-size: 15px; font-weight: 600; color: #8A1C1C">That payment was not completed, or its 30 days have passed.</p>}
            {props.unlock === "try again" && <p role="status" style="margin: 0; font-size: 15px; font-weight: 600; color: #5C4300">Your payment could not be checked just now. Reload this page in a minute.</p>}
            {props.unlock === "not set up" && <p role="status" style="margin: 0; font-size: 15px; font-weight: 600; color: #5C4300">Payments are not switched on yet.</p>}
            {!props.sampleOnly && props.unlock !== "checking" && (
              <div>
                <button type="button" onClick={props.onPay} style={PRIMARY}>Get the full package, $129</button>
              </div>
            )}
            {!props.sampleOnly && (
              <p style="margin: 0; font-size: 13px; line-height: 1.5; color: #5B6675">
                You pay on Stripe's page. Your numbers stay in this browser while you pay, and your tax returns are never sent. Refund within 30 days, no questions asked.
              </p>
            )}
            {props.sampleOnly && (
              <>
                <div style="display: flex; flex-wrap: wrap; gap: 12px">
                  <button type="button" disabled={making} onClick={() => void download("pdf")} style={SECONDARY}>See the sample package, PDF</button>
                  <button type="button" disabled={making} onClick={() => void download("xlsx")} style={SECONDARY}>See the sample package, Excel</button>
                </div>
                <p style="margin: 0; font-size: 13px; line-height: 1.5; color: #5B6675">
                  Made on this computer from the made-up sample company's files.
                </p>
              </>
            )}
          </>
        )}
        {props.isHeld && (
          <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; font-size: 13px; color: #46515F">
            <span>Your numbers are held in this browser.</span>
            <button type="button" onClick={props.onDeleteHeld} style={`${BACK}; font-size: 13px`}>Delete them from this browser now</button>
          </div>
        )}
      </div>

      <div style={`${CARD}; padding: 24px; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px 24px`}>
        <div style="flex: 1 1 320px; min-width: 0; display: flex; flex-direction: column; gap: 4px">
          <h2 style="margin: 0; font-size: 18px; font-weight: 700; letter-spacing: -0.01em">Save this check</h2>
          <p style="margin: 0; font-size: 14px; line-height: 1.5; color: #46515F">
            Saves your numbers and answers as a small file on this computer, so you can open them again later. Your tax returns are not in it.
          </p>
        </div>
        <button
          type="button"
          onClick={() => save(new TextEncoder().encode(props.savedText()), "Lendro check.json", "application/json")}
          style={SECONDARY}
        >
          Save this check
        </button>
      </div>

      <p style="margin: 0; font-size: 13px; line-height: 1.5; color: #5B6675">
        Lendro prepares documents. It does not predict approval or give lending or financial advice. Household debt payments counted: ${money(paymentsKept(form, false) * 12)} a year.
      </p>

      <div>
        <button type="button" onClick={props.onBack} style={BACK}>Back to the loan</button>
      </div>
    </main>
  );
}
