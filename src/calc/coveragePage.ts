/**
 * The screen side of the free coverage calculator (coverage-calculator.html).
 * It reads the boxes, asks coverage.ts for the result and writes it on the page.
 * It sends nothing and keeps nothing: there is no network call and no storage in this file or in coverage.ts.
 */

import { calculate, cashFromReturnLines, dollars, problems, SAMPLE, times, type CalculatorField, type CalculatorForm } from "./coverage";

const TONE = { good: "#0B6B4F", warn: "#5C4300", bad: "#8A1C1C", none: "#46515F" } as const;
const FIELDS: readonly CalculatorField[] = ["cash", "amount", "rate", "term", "otherMonthly"];

const box = (id: string) => document.getElementById(id) as HTMLInputElement;
const part = (id: string) => document.getElementById(id) as HTMLElement;

function readForm(): CalculatorForm {
  return { cash: box("cash").value, amount: box("amount").value, rate: box("rate").value, term: box("term").value, otherMonthly: box("otherMonthly").value };
}

/** True once "Work it out" has been pressed: from then on the result follows the boxes. */
let asked = false;

function show(moveToProblem: boolean): void {
  const form = readForm();
  const found = problems(form);
  // The list sits inside the part that is said aloud, so a screen reader still hears it as a list.
  part("problem-list").replaceChildren(
    ...found.map((problem) => {
      const item = document.createElement("li");
      item.textContent = problem.text;
      return item;
    }),
  );
  part("problems").hidden = found.length === 0;
  for (const field of FIELDS) {
    if (found.some((problem) => problem.field === field)) box(field).setAttribute("aria-invalid", "true");
    else box(field).removeAttribute("aria-invalid");
  }

  const result = calculate(form);
  part("result").hidden = result === null;
  if (result === null) {
    if (moveToProblem && found[0]) box(found[0].field).focus();
    return;
  }

  part("r-coverage").textContent = times(result.coverage);
  part("r-status").textContent = result.status.text;
  part("r-status").style.color = TONE[result.status.tone];
  part("r-monthly").textContent = `${dollars(result.newLoanMonthlyPayment)} a month`;
  part("r-yearly").textContent = `${dollars(result.newLoanAnnualPayments)} a year`;
  part("r-other-row").hidden = result.otherAnnualPayments === 0;
  part("r-other").textContent = `${dollars(result.otherAnnualPayments)} a year`;
  part("r-sum").textContent = `${dollars(result.cashAvailable)} ÷ ${dollars(result.allAnnualPayments)} = ${times(result.coverage)}`;
  part("r-largest-bank").textContent = dollars(result.largestLoan.atBankTarget);
  part("r-largest-bank-bar").textContent = times(result.bankTarget);
  part("r-largest-sba").textContent = dollars(result.largestLoan.atSbaMinimum);
}

function fillCashFromLines(): void {
  const cash = cashFromReturnLines(box("income").value, box("depreciation").value, box("interest").value);
  if (cash === null) return;
  box("cash").value = dollars(cash).replace("$", "");
  if (asked) show(false);
}

part("calculator").addEventListener("submit", (event) => {
  event.preventDefault();
  asked = true;
  show(true);
});

for (const field of FIELDS) box(field).addEventListener("input", () => asked && show(false));
for (const id of ["income", "depreciation", "interest"]) box(id).addEventListener("input", fillCashFromLines);

part("sample").addEventListener("click", () => {
  for (const field of FIELDS) box(field).value = SAMPLE[field];
  asked = true;
  show(false);
});

// The form is shown only when this script has started; without it the page says so instead.
part("calculator").hidden = false;
