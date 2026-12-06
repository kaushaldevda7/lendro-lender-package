# Log

Newest entry first. One entry for every working session.

## 6 December 2026, third session: design v3

**Finished**

- Design v3 is drawn: https://claude.ai/artifact/5nSaecaV1TKcT4LLvFocmh. The v2 design is untouched.
- What changed from v2: three years on every screen and on both package pages; the SBA minimums beside the 1.25 bank target on the results screen; each loan marked business or household; a "this year so far" block with sales, profit, depreciation, interest and what the business owns and owes; a block for another business the owner has; "in the format lenders use"; the 30-day refund line.
- The made-up third year for Harbor Street Bakery (2023): gross receipts 1,455,000, interest 27,400, depreciation 46,200, ordinary business income 181,400, cash available 255,000, personal tax 37,000, total assets 571,300, total liabilities 339,800.
- The business or household choice settles the open design point in `docs/architecture.md`.

**Next**

1. Made-up sample returns for the test files.
2. The checklist of factual claims on the current site.
3. The visit counter and the first preview on Cloudflare.

**Questions for KD**

- None.

## 6 December 2026, second session: decisions made, the free check's maths

**Finished**

- KD said yes to all ten new decisions. Two changed on the way: the name check is a lawyer's quote before launch, and GitHub stays on the free plan until the lock on `main` is decided before launch.
- The repository is `kaushaldevda7/lendro-lender-package`. `main` and `dev` are pushed, and GitHub Actions passed on `dev`.
- The weekday build check-in is created: Monday to Friday, 5:23 am Toronto time.
- New engine code, `src/engine/check.ts`: the whole free check in one function. Up to three years, each set against SBA's minimum (1.10 up to $350,000, 1.15 above) and the 1.25 bank target, global coverage against 1.0, the largest loan at each bar, and whether a lender will ask for projections. 37 tests pass.
- Cloudflare: the connector sees one account with nothing in it yet.

**Next**

1. Design v3: three years, SBA minimums shown, the fuller "this year so far" block with business and household debts apart, and "in the format lenders use".
2. Made-up sample returns for the test files.
3. The checklist of factual claims on the current site, for KD to mark true or false.
4. The anonymous visit counter, and the first preview on Cloudflare.

**Questions for KD**

- None. One step is needed: open Workers & Pages once in the Cloudflare dashboard, so the account gets its preview address.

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
