import { describe, expect, it } from "vitest";
import { summaryLine } from "./describe";
import { buildReview, stillNeeded } from "./review";
import { TYPED_KINDS, typedReturn, typedRow, yearsToOffer } from "./typed";

describe("a return typed by hand, with no file", () => {
  it("offers the three tax years before this one", () => {
    expect(yearsToOffer(new Date(2026, 11, 8))).toEqual([2025, 2024, 2023]);
    expect(yearsToOffer(new Date(2027, 0, 2))).toEqual([2026, 2025, 2024]);
  });

  for (const { kind } of TYPED_KINDS) {
    it(`${kind}: Review has the years and asks for the numbers`, () => {
      const review = buildReview([typedReturn(kind, 2025), typedReturn(kind, 2024), typedReturn(kind, 2023)]);
      expect(review.businessKind).not.toBeNull();
      expect(review.years).toEqual([2023, 2024, 2025]);
      // Nothing is filled in for the owner: every number that is needed is still to be typed.
      expect(review.rows.every((row) => review.years.every((year) => row.cells[year]!.amount === null))).toBe(true);
      const needed = stillNeeded(review, {});
      expect(needed.length).toBeGreaterThan(0);
      expect(needed.some((n) => n.id === "businessIncome" && n.year === 2025)).toBe(true);
    });
  }

  it("shows as a row that is not a file", () => {
    const row = typedRow("Schedule C", 2025);
    expect(row.title).toBe("Schedule C (Form 1040), tax year 2025");
    expect(summaryLine([row])).toBe("Nothing was uploaded.");
  });
});
