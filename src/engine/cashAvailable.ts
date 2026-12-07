/**
 * Cash a business had available to pay debt in a year, worked out from its tax return:
 * the return's business income, plus depreciation, plus interest. Depreciation is added back because no cash
 * left the business for it. Interest is added back because it is part of the debt payments it is measured against.
 *
 * Returns null when any of the three is not known, so a missing line is never counted as zero.
 */
export interface ReturnFigures {
  businessIncome: number | null;
  depreciation: number | null;
  interest: number | null;
}

export function cashAvailableFromReturn(figures: ReturnFigures): number | null {
  const { businessIncome, depreciation, interest } = figures;
  if (businessIncome === null || depreciation === null || interest === null) return null;
  return businessIncome + depreciation + interest;
}

/**
 * The same for a C corporation, which pays its own income tax: the tax is taken off, because it left the business.
 * Returns null when any figure is not known.
 */
export function cashAvailableFromCCorporationReturn(figures: ReturnFigures & { incomeTax: number | null }): number | null {
  const beforeTax = cashAvailableFromReturn(figures);
  if (beforeTax === null || figures.incomeTax === null) return null;
  return beforeTax - figures.incomeTax;
}
