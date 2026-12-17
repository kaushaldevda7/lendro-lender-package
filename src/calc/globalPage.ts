/**
 * The screen side of the free global cash flow calculator (global-cash-flow-calculator.html).
 * It reads the boxes, asks global.ts for the result and writes it on the page.
 * It sends nothing and keeps nothing: there is no network call and no storage in this file or in global.ts.
 */

import { cashFromReturnLines, dollars, times } from "./coverage";
import { calculate, problems, SAMPLE, statusLine, type GlobalField, type GlobalForm } from "./global";

const TONE = { good: "#0B6B4F", bad: "#8A1C1C" } as const;
const FIELDS: readonly GlobalField[] = ["cash", "wages", "tax", "living", "amount", "rate", "term", "otherMonthly", "householdMonthly", "secondCash", "secondMonthly"];

const box = (id: string) => document.getElementById(id) as HTMLInputElement;
const part = (id: string) => document.getElementById(id) as HTMLElement;

function readForm(): GlobalForm {
  const form = {} as GlobalForm;
  for (const field of FIELDS) form[field] = box(field).value;
  return form;
}

/** True once "Work it out" has been pressed: from then on the result follows the boxes. */
let asked = false;

/** A row of the sum that is shown only when it has something in it. */
function row(id: string, shown: boolean, text: string): void {
  part(`${id}-row`).hidden = !shown;
  part(id).textContent = text;
}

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
    const first = found[0];
    if (moveToProblem && first) {
      // A box inside the closed part cannot take the keyboard until the part is open.
      if (first.field === "secondCash" || first.field === "secondMonthly") (part("second") as HTMLDetailsElement).open = true;
      box(first.field).focus();
    }
    return;
  }

  const line = statusLine(result);
  part("r-coverage").textContent = times(result.coverage);
  part("r-status").textContent = line.text;
  part("r-status").style.color = TONE[line.tone];

  part("r-cash").textContent = dollars(result.cashAvailable);
  part("r-wages").textContent = dollars(result.ownerWages);
  part("r-tax").textContent = dollars(result.personalIncomeTax);
  part("r-living").textContent = dollars(result.livingCosts);
  row("r-second-cash", result.secondBusinessCash !== null, dollars(result.secondBusinessCash ?? 0));
  part("r-global-cash").textContent = dollars(result.globalCash);

  part("r-new").textContent = `${dollars(result.newLoanAnnualPayments)} a year`;
  part("r-new-monthly").textContent = dollars(result.newLoanMonthlyPayment);
  row("r-other", result.otherAnnualPayments > 0, `${dollars(result.otherAnnualPayments)} a year`);
  row("r-household", result.householdAnnualPayments > 0, `${dollars(result.householdAnnualPayments)} a year`);
  row("r-second", result.secondBusinessAnnualPayments > 0, `${dollars(result.secondBusinessAnnualPayments)} a year`);
  part("r-all").textContent = `${dollars(result.allAnnualPayments)} a year`;

  part("r-sum").textContent = `${dollars(result.globalCash)} ÷ ${dollars(result.allAnnualPayments)} = ${times(result.coverage)}`;
  part("r-business").textContent = times(result.businessCoverage);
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
