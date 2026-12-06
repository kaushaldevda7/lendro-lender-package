/**
 * Harbor Street Bakery LLC: the made-up sample company used in the approved design and in the tests.
 * Nothing here comes from a real business or a real tax return.
 */

export const harborStreetBakery = {
  loan: { amount: 1_000_000, annualRatePercent: 9.5, termYears: 10 },

  years: {
    2025: {
      grossReceipts: 1_412_600,
      officerCompensation: 96_000,
      interest: 22_800,
      depreciation: 41_500,
      ordinaryBusinessIncome: 184_200,
      /** Ordinary business income plus depreciation plus interest. */
      cashAvailable: 248_500,
      personalIncomeTax: 36_500,
    },
    2024: {
      grossReceipts: 1_502_800,
      officerCompensation: 96_000,
      interest: 25_100,
      depreciation: 44_000,
      ordinaryBusinessIncome: 201_300,
      cashAvailable: 270_400,
      personalIncomeTax: 38_900,
    },
  },

  /** Household living costs for a year, as typed in by the owner. */
  livingCosts: 36_000,

  /** Loans the owner has now, with monthly payments. */
  existingLoans: [
    { name: "Equipment loan", monthlyPayment: 2_150, paidOffByNewLoan: true, household: false },
    { name: "Mortgage", monthlyPayment: 2_400, paidOffByNewLoan: false, household: true },
    { name: "Car loan", monthlyPayment: 800, paidOffByNewLoan: false, household: true },
  ],
} as const;
