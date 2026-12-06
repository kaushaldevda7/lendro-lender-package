import { describe, expect, it } from "vitest";
import { annualPayments, monthlyPayment, paymentCount, paymentFactor } from "./loan";
import { harborStreetBakery } from "./testdata/harborStreetBakery";

const sample = harborStreetBakery.loan;

/** A second way to reach the answer: pay the loan down month by month and return what is left. */
function balanceAfterAllPayments(
  amount: number,
  annualRatePercent: number,
  termYears: number,
  payment: number,
): number {
  const monthlyRate = annualRatePercent / 100 / 12;
  let balance = amount;
  for (let month = 0; month < Math.round(termYears * 12); month += 1) {
    balance = balance * (1 + monthlyRate) - payment;
  }
  return balance;
}

describe("loan payments", () => {
  it("matches the approved design: $1,000,000 at 9.5% over 10 years", () => {
    expect(Math.round(monthlyPayment(sample))).toBe(12_940);
    expect(Math.round(annualPayments(sample))).toBe(155_277);
  });

  it("matches the approved design at $500,000: $6,470 a month", () => {
    expect(Math.round(monthlyPayment({ ...sample, amount: 500_000 }))).toBe(6_470);
  });

  it("pays each loan off exactly, checked month by month", () => {
    const cases = [
      [1_000_000, 9.5, 10],
      [350_000, 11.25, 7],
      [2_400_000, 6.875, 25],
      [80_000, 12, 2.5],
    ] as const;
    for (const [amount, annualRatePercent, termYears] of cases) {
      const payment = monthlyPayment({ amount, annualRatePercent, termYears });
      const left = balanceAfterAllPayments(amount, annualRatePercent, termYears, payment);
      expect(Math.abs(left)).toBeLessThan(0.01);
    }
  });

  it("splits the amount evenly when the rate is zero", () => {
    expect(monthlyPayment({ amount: 120_000, annualRatePercent: 0, termYears: 10 })).toBe(1_000);
  });

  it("has no payment when the term is zero or nothing is borrowed", () => {
    expect(monthlyPayment({ amount: 100_000, annualRatePercent: 9.5, termYears: 0 })).toBe(0);
    expect(monthlyPayment({ amount: 0, annualRatePercent: 9.5, termYears: 10 })).toBe(0);
    expect(paymentFactor(9.5, 0)).toBe(0);
  });

  it("counts monthly payments, part years included", () => {
    expect(paymentCount(10)).toBe(120);
    expect(paymentCount(7.5)).toBe(90);
  });

  it("refuses negative inputs and inputs that are not numbers", () => {
    expect(() => monthlyPayment({ amount: -1, annualRatePercent: 9.5, termYears: 10 })).toThrow(RangeError);
    expect(() => monthlyPayment({ amount: 1, annualRatePercent: -9.5, termYears: 10 })).toThrow(RangeError);
    expect(() => monthlyPayment({ amount: 1, annualRatePercent: 9.5, termYears: -10 })).toThrow(RangeError);
    expect(() => monthlyPayment({ amount: Number.NaN, annualRatePercent: 9.5, termYears: 10 })).toThrow(RangeError);
    expect(() => paymentFactor(Number.POSITIVE_INFINITY, 10)).toThrow(RangeError);
  });
});
