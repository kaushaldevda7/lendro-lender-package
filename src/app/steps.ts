/**
 * The four steps, and what the browser tab says on each. A person who cannot see the screen hears the title
 * and the step's heading when the step changes, so the title names the step and where it sits in the four.
 */

export const STEPS = ["Upload", "Review", "Loan", "Results"] as const;
export type Step = (typeof STEPS)[number];

const HEADING: Record<Step, string> = {
  Upload: "Add your tax returns",
  Review: "Check what we read",
  Loan: "About the loan",
  Results: "Your results",
};

/** The page title for a step, such as "Check what we read (step 2 of 4) - Lendro". */
export function stepTitle(step: Step): string {
  return `${HEADING[step]} (step ${STEPS.indexOf(step) + 1} of ${STEPS.length}) - Lendro`;
}

/** The heading each step shows, so a test can hold the screens and the titles together. */
export function stepHeading(step: Step): string {
  return HEADING[step];
}
