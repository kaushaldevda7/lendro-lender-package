/**
 * Step 3, Loan: what a tax return does not say. The loan wanted, the loans in place now, this year so far,
 * another business, and household living costs.
 */

import { annualPayments, monthlyPayment } from "../engine/loan";
import { loanProblems, paymentsKept, type ExistingLoan, type LoanForm } from "./loanForm";
import { money, typedAmount } from "./review";
import { BACK, Field, PRIMARY, PRIMARY_OFF, Problems, SECONDARY, Section } from "./ui";

const dollars = (amount: number) => `$${money(amount)}`;

function toggleStyle(on: boolean): string {
  return `min-height: 44px; padding: 0 14px; border-radius: 8px; border: 1px solid ${on ? "#0F1B2D" : "#B9C0C9"}; background: ${on ? "#0F1B2D" : "#FFFFFF"}; color: ${on ? "#FFFFFF" : "#0F1B2D"}; font: 600 14px Inter, system-ui, sans-serif; cursor: pointer`;
}

export function LoanStep(props: { form: LoanForm; setForm: (form: LoanForm) => void; onBack: () => void; onNext: () => void }) {
  const { form, setForm } = props;
  const set = (patch: Partial<LoanForm>) => setForm({ ...form, ...patch });
  const setLoan = (index: number, patch: Partial<ExistingLoan>) =>
    set({ loans: form.loans.map((loan, i) => (i === index ? { ...loan, ...patch } : loan)) });
  const soFar = (patch: Partial<LoanForm["soFar"]>) => set({ soFar: { ...form.soFar, ...patch } });
  const other = (patch: Partial<LoanForm["other"]>) => set({ other: { ...form.other, ...patch } });

  const amount = typedAmount(form.amount);
  const rate = typedAmount(form.rate);
  const term = typedAmount(form.term);
  const terms =
    typeof amount === "number" && amount > 0 && typeof rate === "number" && rate >= 0 && rate <= 40 && typeof term === "number" && term > 0 && term <= 40
      ? { amount, annualRatePercent: rate, termYears: term }
      : null;
  const owns = typedAmount(form.soFar.owns);
  const owes = typedAmount(form.soFar.owes);
  const problems = loanProblems(form);

  return (
    <main style="max-width: 760px; margin: 0 auto; padding: 48px 32px; display: flex; flex-direction: column; gap: 24px">
      <div style="display: flex; flex-direction: column; gap: 8px">
        <h1 style="margin: 0; font-size: 32px; font-weight: 700; letter-spacing: -0.02em">About the loan</h1>
        <p style="margin: 0; font-size: 16px; line-height: 1.5; color: #46515F">Enter what you plan to ask for. You can try other amounts on the next screen.</p>
      </div>

      <Section title="The loan you want">
        <Field label="Business name" numeric={false} value={form.businessName} onInput={(v) => set({ businessName: v })} width="100%" />
        <div style="display: flex; flex-wrap: wrap; gap: 16px">
          <Field label="Amount" before="$" value={form.amount} onInput={(v) => set({ amount: v })} width="200px" />
          <Field label="Interest rate" after="%" value={form.rate} onInput={(v) => set({ rate: v })} width="120px" />
          <Field label="Term" after="years" value={form.term} onInput={(v) => set({ term: v })} width="120px" />
        </div>
        <Field label="What the loan is for" numeric={false} value={form.purpose} onInput={(v) => set({ purpose: v })} width="100%" />
        <div class="num" style="font-size: 15px; color: #46515F">
          Payment: <strong style="color: #0F1B2D">{terms ? `${dollars(monthlyPayment(terms))} a month` : "enter the amount, rate and term"}</strong>
          {terms ? `, ${dollars(annualPayments(terms))} a year` : ""}
        </div>
      </Section>

      <Section
        title="Loans you have now"
        lead="Tax returns don't list your loans, so add them here. Include loans from owners. Say whether each one is the business's or your household's, because a lender counts them differently."
      >
        {form.loans.map((loan, i) => (
          <div key={i} style="display: flex; flex-direction: column; gap: 12px; padding: 16px; border: 1px solid #E3E6EA; border-radius: 10px">
            <div style="display: flex; flex-wrap: wrap; gap: 16px">
              <Field label={`Loan ${i + 1} name`} numeric={false} value={loan.name} onInput={(v) => setLoan(i, { name: v })} width="220px" />
              <Field label="Monthly payment" before="$" after="a month" value={loan.pay} onInput={(v) => setLoan(i, { pay: v })} width="180px" />
            </div>
            <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px">
              <div role="group" aria-label={`Loan ${i + 1} belongs to`} style="display: flex; gap: 8px">
                <button type="button" aria-pressed={loan.business} onClick={() => setLoan(i, { business: true })} style={toggleStyle(loan.business)}>Business</button>
                <button type="button" aria-pressed={!loan.business} onClick={() => setLoan(i, { business: false })} style={toggleStyle(!loan.business)}>Household</button>
              </div>
              <label style="display: inline-flex; align-items: center; gap: 8px; min-height: 44px; font-size: 14px">
                <input type="checkbox" checked={loan.paidOff} onChange={(event) => setLoan(i, { paidOff: event.currentTarget.checked })} style="width: 20px; height: 20px" />
                The new loan pays this off
              </label>
              <button type="button" onClick={() => set({ loans: form.loans.filter((_, j) => j !== i) })} style={`${BACK}; font-size: 14px; margin-left: auto`}>Remove</button>
            </div>
          </div>
        ))}
        <div>
          <button type="button" onClick={() => set({ loans: [...form.loans, { name: "", pay: "", paidOff: false, business: true }] })} style={SECONDARY}>Add a loan</button>
        </div>
        <div class="num" style="font-size: 14px; color: #46515F">
          Payments that continue: business <strong style="color: #0F1B2D">{dollars(paymentsKept(form, true))}</strong>, household{" "}
          <strong style="color: #0F1B2D">{dollars(paymentsKept(form, false))}</strong> a month
        </div>
      </Section>

      <Section
        title="This year so far"
        lead="Your last tax return is months old, so a lender also asks for this year's numbers. Take them from your bookkeeping. Lenders want them no more than 120 days old. You can leave this for later: it goes in the full package, not in the free check."
      >
        <Field label="Numbers run through" numeric={false} placeholder="Such as October 2026" value={form.soFar.through} onInput={(v) => soFar({ through: v })} width="100%" />
        <div style="display: flex; flex-wrap: wrap; gap: 16px">
          <Field label="Sales" before="$" value={form.soFar.sales} onInput={(v) => soFar({ sales: v })} />
          <Field label="Profit before tax" before="$" value={form.soFar.profit} onInput={(v) => soFar({ profit: v })} />
          <Field label="Depreciation" before="$" value={form.soFar.depreciation} onInput={(v) => soFar({ depreciation: v })} />
          <Field label="Interest paid" before="$" value={form.soFar.interest} onInput={(v) => soFar({ interest: v })} />
        </div>
        <div style="font-size: 15px; font-weight: 600">What the business owns and owes today</div>
        <div style="display: flex; flex-wrap: wrap; gap: 16px">
          <Field label="Everything it owns" before="$" value={form.soFar.owns} onInput={(v) => soFar({ owns: v })} />
          <Field label="Everything it owes" before="$" value={form.soFar.owes} onInput={(v) => soFar({ owes: v })} />
        </div>
        {typeof owns === "number" && typeof owes === "number" && (
          <div class="num" style="font-size: 14px; color: #46515F">
            Owned after debts: <strong style="color: #0F1B2D">{owns - owes < 0 ? `-${dollars(owes - owns)}` : dollars(owns - owes)}</strong>
          </div>
        )}
      </Section>

      <Section title="Another business you own" lead="If you own 20% or more of another business, a lender counts its cash and its debts too.">
        <label style="display: inline-flex; align-items: center; gap: 8px; min-height: 44px; font-size: 15px">
          <input type="checkbox" checked={form.other.has} onChange={(event) => other({ has: event.currentTarget.checked })} style="width: 20px; height: 20px" />
          I own 20% or more of another business
        </label>
        {form.other.has && (
          <>
            <Field label="Its name" numeric={false} value={form.other.name} onInput={(v) => other({ name: v })} width="100%" />
            <div style="display: flex; flex-wrap: wrap; gap: 16px">
              <Field label="Cash it has for debt payments" before="$" after="a year" value={form.other.cash} onInput={(v) => other({ cash: v })} width="220px" />
              <Field label="Its debt payments" before="$" after="a year" value={form.other.debt} onInput={(v) => other({ debt: v })} width="220px" />
            </div>
          </>
        )}
      </Section>

      <Section
        title="Household living costs"
        lead="A lender subtracts what your household spends in a year. This is a starting estimate. Use your own figure if you know it."
      >
        <div style="display: flex; max-width: 280px">
          <Field label="Living costs" before="$" after="a year" value={form.living} onInput={(v) => set({ living: v })} />
        </div>
      </Section>

      <Problems list={problems} />

      <div style="display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 16px">
        <button type="button" onClick={props.onBack} style={BACK}>Back to the numbers</button>
        <button type="button" disabled={problems.length > 0} onClick={props.onNext} style={problems.length > 0 ? PRIMARY_OFF : PRIMARY}>
          See my results
        </button>
      </div>
    </main>
  );
}
