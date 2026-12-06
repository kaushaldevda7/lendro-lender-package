# Log

Newest entry first. One entry for every working session.

## 6 December 2026: Phase 1 started

**Finished**

- The repository foundation: the session rules (`CLAUDE.md`), the README, this log, the plan snapshot and the architecture notes.
- Test tooling: TypeScript, Vite and Vitest, pinned. `npm run check` runs the type check, the tests and the build.
- First engine code: loan payments, business coverage, global coverage and the largest loan, plus the thresholds file with SBA's figures and their page numbers.
- 29 tests pass. They reproduce the approved design's sample numbers for Harbor Street Bakery: $12,940 a month, business coverage of 1.60 and 1.74, global coverage of 1.40 and 1.51, and a largest loan of $1,280,000.
- A blank page that builds.

**Not done, and why**

- GitHub Actions has not run yet, because nothing had been pushed when this entry was written.
- Hosting, the visit counter, the sample returns and the approval lock are still to come in Phase 1.

**Open design point**

- The approved v2 design lists all of the owner's loans together and counts the ones that stay in place only in global coverage. SBA counts every business debt in business coverage. The engine already takes business debts and household debts separately. The Loan step needs a "business or household" choice for each loan. This belongs with decision 3 in the plan's new decisions list.

**Next**

1. Confirm GitHub Actions passes on the first push.
2. Made-up sample returns for the test files: official blank IRS forms filled with made-up numbers.
3. The checklist of factual claims on the current site, for KD to mark true or false.
4. The anonymous visit counter.

**Questions for KD**

- Yes to the ten decisions under "New decisions from the operations research" in the plan?
