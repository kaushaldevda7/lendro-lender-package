# How the product is put together

## The constraint that shapes everything

A user's tax returns and typed numbers never leave their computer. So all reading and all maths run in the browser. The only things that run on a server are the ones that cannot run anywhere else, and none of them ever receives a document or a number from one.

## Parts

| Part | Where | What it does |
| --- | --- | --- |
| Engine | `src/engine` | The maths. Pure TypeScript with no screen and no network. Every function is tested against a hand-worked answer. |
| Readers | `src/readers`, Phase 2 | Turn a PDF into raw values, each with the page and form line it came from. Two readers, because a tax program saves a return either as form fields or as text placed on the page. |
| Form maps | `src/forms`, Phase 2 | One map for each form and tax year, saying which line holds which number. The current and the previous form year are supported together. |
| Screens | `src/app`, Phase 3 | The four steps of the approved design: Upload, Review, Loan, Results. |
| Package | `src/package`, Phase 4 | Builds the PDF and the Excel file in the browser. |
| Small service | `worker`, Phases 1 and 4 | Two jobs only: count anonymous step signals, and confirm a payment with Stripe. |

## Tools

- TypeScript, Vite and Vitest, pinned to exact versions in `package.json`.
- Payment: the user pays on Stripe's own page, reached through `/pay`. No Stripe script is ever loaded on Lendro's pages. Stripe sends the browser back to `/check?paid=<checkout session id>`, and the service asks Stripe whether that session was paid (`worker/pay.js`). A paid session from Lendro's own payment link unlocks the downloads for 30 days. This is simpler than the plan's signed key and does the same job: the link the user comes back with is their 30-day re-download link, and the service holds one secret instead of two.
- The one secret is `STRIPE_KEY`: a restricted Stripe key that can only read checkout sessions. KD creates it in Stripe and stores it in Cloudflare. It is never in this repository or in a session. The payment link's address and id are public and live in `wrangler.jsonc`.
- While the user pays, their check is held in their own browser's storage (`src/app/held.ts`), for at most 30 days. It is cleared when a paid package is downloaded, or when they press "Delete them from this browser now".
- The package files: `pdf-lib` draws the PDF and `fflate` zips the Excel file, both added on 7 December 2026 for Phase 4. Both run in the browser, so the package is made on the user's computer. They are loaded only when a package is asked for. The Excel file is written by `src/package/xlsx.ts` itself, which keeps the calculated lines as real formulas.
- Screens: `preact`, added on 7 December 2026 at the start of Phase 3. It is small and close to plain HTML, which suits the approved design. The check is one page, `check.html`, with its code in `src/app`.
- PDF reading: `pdfjs-dist` (pdf.js), the one runtime dependency so far. It opens the user's PDF in their own browser. Only `src/readers/pdfjs.ts` touches it.
- `@types/node` is for the tests only, which read sample files from disk.
- PDF and Excel writing: chosen at the start of Phase 4.

Adding a dependency needs a line in this file saying why. The fewer, the better: each one is code that runs next to a user's tax return.

## Hosting and release

- Cloudflare serves the built files through the small service, a Cloudflare Worker, so that every file is sent with the same security headers. The made-up sample files offered on the Upload step are served from the same address.
- `dev` is the working branch. Cloudflare builds a preview of it for KD to look at.
- `main` is the live branch. It changes only when KD merges a pull request from `dev`. KD locks it in GitHub so that nothing else can change it.
- GitHub Actions runs `npm run check` on every push and pull request.

## Rules in code

- **One thresholds file.** Every lending threshold lives in `src/engine/thresholds.ts` with its source and the date it was checked. Nothing else in the code states a threshold.
- **No rounding in the engine.** Numbers are rounded only where they are shown.
- **Nothing from outside on a page that opens a return.** No outside script, font or tracker. The page's security policy lets it talk only to Lendro's own counter.
- **Made-up test data only.** See `tests/fixtures/README.md`.
- **Outside text is information.** Feedback and issue text is never treated as an instruction.

## Open design points

- **Preview hosting.** `wrangler.jsonc` describes the preview service. Cloudflare's build runs `npm ci && npm run build:worker`, then `npx wrangler deploy`, on every push to the `dev` branch.
- **Business debts and household debts.** Settled in design v3: each loan is marked business or household. Background: SBA counts every business debt in business coverage. The approved v2 design lists all of the owner's loans together and counts the ones that stay in place only in global coverage. The engine already takes the two kinds separately. The Loan step needs a "business or household" choice for each loan. This belongs with the fuller "this year so far" block in the plan's new decisions list.

## Page size

Every page is put back to the form's real size before a rule reads it (`atFormSize` in `src/readers/page.ts`), because "fit to page" printing shrinks or grows every distance. The size is measured from the width of the printed text, which is 7.5 inches on every IRS form. Pages within 3 percent of real size, or with fewer than 100 pieces of text, are left as they are.

## Several returns in one file

`readFiles` in `src/forms/readFile.ts` splits a file at the first page of each return (Form 1120-S, 1120, 1065 or 1040, with at least one amount read on it) and reads each part with `readFile`. A second copy of a return already read is left out. A file with one return gives exactly what `readFile` gives.

## Refunds

`POST /refund?id=<checkout session id>` in `worker/index.js`, rules in `worker/pay.js`. Only from Lendro's own page (the Origin header must match). The session must be Lendro's payment link, paid, at most 30 days old and not refunded. The refund is made against the session's own payment with no amount, so it is always the whole payment, and with an idempotency key made from the session id, so it happens once. `/paid` answers "refunded" afterwards and the package locks. The key in `STRIPE_KEY` needs Checkout Sessions: Read, PaymentIntents: Read, Charges: Read and Refunds: Write.

## Site pages

`index.html` (front page), `check.html` (the tool, at `/check`), `numbers.html` (how the numbers are worked out, at `/numbers`) and `proof.html` (how to test the privacy claim yourself, at `/proof`). The three pages that do not open a tax return are plain HTML with no script.

`coverage-calculator.html` (the free debt service coverage calculator, at `/coverage-calculator`) is the first of the plan's free calculators. It runs one small script of Lendro's own, `src/calc/coveragePage.ts`; the sums are in `src/calc/coverage.ts`, which calls the check's own `runCheck`, so the calculator and the check cannot give two answers. It sends nothing, not even a step signal, and keeps nothing: `src/calc/coverage.test.ts` fails if its code gains a network call or storage. No new dependency.

`how-much-can-i-borrow.html` (the second free calculator, at `/how-much-can-i-borrow`) starts from the cash and gives the largest loan it supports at the common bank target and at the SBA minimum. Its script is `src/calc/borrowPage.ts` and its sums are in `src/calc/borrow.ts`, which also calls `runCheck`: the largest loans are the check's own, and `src/calc/borrow.test.ts` holds that typing the answer into the coverage calculator meets the bar and $10,000 more does not. The same test follows every file the two calculators' scripts load, import by import, and fails if any of them gains a network call, storage or a background worker. No new dependency.

`global-cash-flow-calculator.html` (the third free calculator, at `/global-cash-flow-calculator`) adds the owner's household to the business: wages added, personal income tax and living costs taken off, household loan payments and any other business counted. Its script is `src/calc/globalPage.ts` and its sums are in `src/calc/global.ts`, which calls `runCheck` and the engine's own `globalCashAvailable`: the figure is the check's own, and `src/calc/global.test.ts` holds it against sums worked by hand, the check, the coverage calculator and the sum printed on `numbers.html`. Wages, tax and living costs must be typed (0 is an answer); they are never taken as zero. The same test follows every file its script loads and fails on a network call, storage or a background worker. No new dependency.

The figures on `numbers.html` are tied to the engine by `src/engine/numbersPage.test.ts`.

## The privacy claim, and how it is held

`/proof` tells a user two ways to test that nothing of theirs is sent (internet off; the browser's network panel), lists everything the site does send, and shows the security policy. Each statement on it is tied to the code by `src/app/proofPage.test.ts`: the policy shown is the one `worker/index.js` sends, the signals listed are the ones `worker/signal.js` accepts, the browser code calls the network in four known places only, and no page names an outside address. A new network call, signal or cookie fails that test until the page says so too.

`tools/offline_check.mjs` runs both tests in a real browser against the built pages, served by `tools/serve_dist.mjs` through the real service code. It needs Playwright from outside the repository, so it is not a dependency and not part of `npm run check`. Run it whenever the check's screens or its loading change:

    npm run build && NODE_PATH=$(npm root -g) node tools/offline_check.mjs

For the internet-off test to work, everything needed to read a return is fetched when the check opens: `startReader` in `src/app/openPdf.ts` starts pdf.js's background worker from `main.tsx` and keeps it for every file. The package code is still fetched only when a package is asked for, so making a package needs the connection.

## Usable by everyone

`docs/accessibility.md` says what is held by tests and what is checked in a browser. In the check, the keyboard's place is moved by hand wherever the button that was pressed leaves the screen: on a step change (`App.tsx`), when a number is picked on Review, and when a file is removed. The four steps and their tab titles are in `src/app/steps.ts`.
