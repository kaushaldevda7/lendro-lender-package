# Plan snapshot

Taken on 6 December 2026 from the plan document: https://claude.ai/artifact/AEGUdszCzhdV4gxniCC93Z

The plan document wins wherever this file differs. Refresh this file when the plan changes.

## The product

- For people applying for a US business loan. The first version is for existing owners. People buying a business come next.
- Four steps: Upload, Review, Loan, Results. The approved design is v2.
- Free check: the coverage ratios, the largest loan the cash flow supports, and the questions a lender is likely to ask. No account needed.
- Full package: a PDF and an Excel file in the format lenders use, with a source line for every figure. $129, one payment.
- Tax returns are read in the browser with fixed rules, not an AI model. Documents and typed numbers never leave the user's computer.
- First forms: 1040 with Schedules C and E, 1120-S, 1065, 1120, and K-1s.
- Digital PDFs only. A scan is named as unreadable and its numbers are typed in.
- Loans, living costs and "this year so far" numbers are typed in, because a tax return does not list them.

## Decided by KD on 6 December 2026

1. Hosting is a new Cloudflare account, separate from everything else.
2. The code lives in a new private repository under KD's GitHub account.
3. The v2 design is what gets built.
4. The tool gets a block for typed "this year so far" numbers.
5. The two privacy lines say that documents and numbers are never sent.
6. Claude prepares a checklist of every factual claim on the current site for KD to mark true or false.
7. No paid ads for now. The question returns after the first sales.
8. The launch price is $129.
9. lendro.ai stays the address and points to the new product at launch.
10. The first version is for owners. Fields for people buying a business come next.

## Also decided by KD on 6 December 2026, after the operations research

1. Three years of returns, not two.
2. Show the SBA minimums (1.10 up to $350,000, 1.15 above, 1.0 with the owners included) beside the 1.25 bank target.
3. A fuller "this year so far" block: a balance sheet, the list of business debts including loans from owners, and any other business the owner has.
4. Change "ready to send" to "in the format lenders use".
5. Keep the user's numbers in their own browser while they pay, cleared after the download, with a "delete now" button.
6. Refunds within 30 days, no questions asked.
7. Take the broker monthly plan off the roadmap for now.
8. Get a trademark lawyer's quote to check the name Lendro before launch. No spending now.
9. GitHub stays on the free plan for now. The lock on `main` is decided before launch.
10. Insurance quotes before the first paid sale.

Design v3 has the first four in it and is what gets built: https://claude.ai/artifact/5nSaecaV1TKcT4LLvFocmh. The v2 design stays untouched.

## Phases

| Phase | What gets built | Done when |
| --- | --- | --- |
| 1. Foundation | Repository and hosting, the visit counter, the scheduled check-ins, made-up sample returns, and the approval lock | A blank page releases, the test files exist, the first check-in has run, and the lock test has passed |
| 2. Engine | The rules that read each tax form and calculate cash flow, coverage and global cash flow | Results match hand-checked answers on every sample file, including output from each supported tax program |
| 3. Free check | The four steps, running fully in the browser | A first-time user finishes a check without help |
| 4. Full package | PDF and Excel export, payment, receipts | A test purchase delivers a correct package |
| 5. Launch site | Front page, pricing, privacy, terms and accessibility pages, first guides and calculators, Search Console, the weekly numbers file | KD approves the preview, the lawyer check is back and the name is cleared |
| 6. Learn and improve | Cases, weekly and monthly reviews, fixes, adviser outreach | Runs every week after launch |

## What always waits for KD's yes

Putting anything live on lendro.ai, spending money, changing prices, sending or posting anything in KD's name, and any change to how user documents are handled.

## Who does what

- Claude builds, tests, drafts, fixes bugs, keeps the log and updates the plan.
- KD approves, merges into `main`, sends anything that goes out in his name, and holds every account and key.
