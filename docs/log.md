# Log

Newest entry first. One entry for every working session.

## 17 December 2026, scheduled weekday session: the third free calculator, global cash flow

The last entry named this as the next task that needs nothing from KD. There were no open issues. The plan does not say the product has launched, and shows no new answer from KD.

**Finished**

- New page on the preview at `/global-cash-flow-calculator`, "Global cash flow calculator", linked from the footer of every plain page, from the other two calculators and from the global coverage part of `/numbers`. It links back to both calculators and to the free check.
- The user types the business's cash for a year, the new loan, the wages the owners take, personal income tax, household living costs, and any household loan payments, other business loans or other business. It shows global coverage, where it stands against SBA's 1.00x with the owners included, every row of the sum (cash, plus wages, less tax, less living costs; each kind of payment), and the business on its own beside it.
- The sums are the check's own: `src/calc/global.ts` calls `runCheck`. With the sample numbers it shows 1.40x ($272,000 ÷ $193,677), the figure of the approved design and of `/numbers`, and 1.60x for the business alone.
- Wages, tax and living costs must be typed, and 0 is an answer: none is taken as zero when empty, and no living cost figure is filled in for the user. Loan payments of another business are not counted unless its cash is typed; the box is named instead. A loss year is worked out, not refused.
- The page says the figure is one year on typed numbers, that a lender works out three years and may count the household differently, and that meeting a bar is not an approval. It shows one bar only, SBA's 1.00x; no bank target is shown for global coverage because `thresholds.ts` holds none.
- The page says "Nothing you type here is sent anywhere", held by tests as on the other two: no network call, storage or background worker in any file its script loads. Calculator visits are still not counted.
- 43 new tests in `src/calc/global.test.ts`. 410 tests pass.
- Checked in a real browser at desktop, phone and 320 pixels: no sideways scroll, no script error, four requests in all (the page and three script files, all Lendro's own), and the result follows the boxes with the internet switched off. Keyboard alone: every box and button in reading order, Enter works it out, and a problem in the closed "Own another business?" part opens it and takes the keyboard there. The automatic accessibility checker was run empty, with the list of what is missing, with a result and with another business, at all three sizes: it finds nothing.

**Limit**

- One year only, and the household is what the user types. The check reads three years from the returns.
- The wage hint names Form 1120-S and Form 1065. A Schedule C owner types 0; the check's "household wages" for a sole proprietor are not asked for here.
- The page carries the preview's "noindex" line, so search engines do not see it until launch.

**Still waiting for KD**

- `STRIPE_KEY` in Cloudflare with four permissions (ninth session's entry of 8 December), then one test purchase and one test refund.
- The legal drafts to the lawyer. Sample returns printed from real tax programs, from accountants.

**Next**

1. KD's test purchase and test refund.
2. With no word from KD: the first guide as a draft for KD ("what lenders look for in a tax return", built on the SBA rule text and the form lines). It is not put on the site until KD approves it.
3. Phase 5 needs KD: the domain, the lawyer's review, the name check, the live Stripe key, and the yes to go live.

**Questions for KD**

- Has KD stored `STRIPE_KEY` in Cloudflare, and did the test purchase deliver the package? Yes or no.
- May the calculator pages send the same anonymous "visit" signal as the check, so their visits are counted? The page's line would change to "the numbers you type are never sent". Yes or no.

## 16 December 2026, scheduled weekday session: the second free calculator, "how much can I borrow"

The last entry named this as the next task that needs nothing from KD. There were no open issues. The plan does not say the product has launched, and shows no new answer from KD.

**Finished**

- New page on the preview at `/how-much-can-i-borrow`, "How much can my business borrow?", linked from the footer of every plain page and from the coverage calculator, which it links back to. The user types the cash available for a year, the rate and term they expect, and any business loan payments that stay. It shows the largest loan that keeps coverage at 1.25x with its monthly payment, the sum behind it (cash divided by 1.25, less the other loans, left for the new loan), and the largest loan at the SBA minimum with its payment.
- SBA's two bars are handled as the check handles them: 1.10x reaches only loans of $350,000 or less, and a larger loan is sized to 1.15x. The page names the bar that was used.
- The sums are the check's own: `src/calc/borrow.ts` calls `runCheck`. With the sample numbers it shows $1,280,000, the same as the check, `/numbers` and the coverage calculator, and $1,390,000 at the SBA minimum.
- When the cash supports no new loan (a loss year, or other loans that already take it) the page says so and shows no loan; room for less than $10,000 is not rounded up. An empty or wrong box is named and never counted as zero. "Work it out from your tax return" and "Try the sample numbers" work as on the first calculator.
- The page says the figure is "the most the cash flow supports, not an amount to borrow", and that meeting a bar is not an approval.
- The page says "Nothing you type here is sent anywhere", held by a test as before. A new test follows every file the two calculators load, import by import, and fails if any of them gains a network call, storage or a background worker. Calculator visits are still not counted.
- The automatic accessibility checker, owed from yesterday, was run on both calculators at desktop and phone size, with the boxes empty, with the list of what is missing, and with a result. It found one thing, on both pages: the list of what is missing was itself marked as the part to say aloud, so a screen reader no longer heard it as a list. Fixed on both, with a test. The checker now finds nothing.
- 35 new tests, most in `src/calc/borrow.test.ts`: the answers against sums worked by hand, against the check, and against the coverage calculator (the largest loan meets the bar, $10,000 more does not). 367 tests pass.
- Checked in a real browser at desktop, phone and 320 pixels: no sideways scroll, no script error, four requests in all (the page and three script files, all Lendro's own), and it works with the internet switched off after the page has opened. Keyboard alone: every box and button in reading order, and Enter works it out. `tools/offline_check.mjs` still passes for the check.

**Limit**

- Both calculators now load three small script files, not two: the build shares the sums between them. All are Lendro's own.
- The calculator sizes the loan on one year of business cash only. It leaves out the household and the 1.0x test with the owners included; the check does those. The page says a lender looks at much more than coverage.
- The page carries the preview's "noindex" line, so search engines do not see it until launch.

**Still waiting for KD**

- `STRIPE_KEY` in Cloudflare with four permissions (ninth session's entry of 8 December), then one test purchase and one test refund.
- The legal drafts to the lawyer. Sample returns printed from real tax programs, from accountants.

**Next**

1. KD's test purchase and test refund.
2. With no word from KD: the third free calculator, global cash flow, on the preview only. Then the first guide as a draft for KD.
3. Phase 5 needs KD: the domain, the lawyer's review, the name check, the live Stripe key, and the yes to go live.

**Questions for KD**

- Has KD stored `STRIPE_KEY` in Cloudflare, and did the test purchase deliver the package? Yes or no.
- May the calculator pages send the same anonymous "visit" signal as the check, so their visits are counted? The page's line would change to "the numbers you type are never sent". Yes or no.

## 15 December 2026, scheduled weekday session: the first free calculator, debt service coverage

The plan's "Bringing volume" lists free calculators for debt service coverage, global cash flow and "how much can I borrow", each working in the browser and linking to the free check. The last entry named them as the next task that needs nothing from KD. There were no open issues. The plan does not say the product has launched.

**Finished**

- New page on the preview at `/coverage-calculator`, "Debt service coverage calculator", linked from the footer of every plain page. The user types the cash available for a year, the loan amount, rate and term, and any business loan payments that stay. It shows the coverage, where it stands against the SBA minimum for a loan of that size and the common bank target, the payment by month and by year, the sum itself, and the largest loan the cash supports at 1.25x and at the SBA minimum.
- "Work it out from your tax return" takes three lines (business income, depreciation, interest), says where they are on the form, and fills the cash box. Beside it and under the result the page offers the free check, which reads the same numbers from the return itself.
- The sums are the check's own: `src/calc/coverage.ts` calls `runCheck`, and the line under the figure is in the check's words. With the sample numbers it shows 1.60x, $12,940 a month and $1,280,000, the same as the check and `/numbers`.
- An empty or wrong box is named and never counted as zero. A loss year is worked out, not refused. "Try the sample numbers" fills the made-up company's figures.
- The page says "Nothing you type here is sent anywhere", and that is held by a test: the calculator's code has no network call, no step signal and no storage, and the form has nowhere to send to. So calculator visits are not counted at all for now.
- 26 new tests (`src/calc/coverage.test.ts`): the answers against sums worked by hand, the bars on the page against `thresholds.ts`, every box labelled, none of the words the site never uses. 332 tests pass.
- Checked in a real browser at desktop, phone and 320 pixels: no sideways scroll, no script error, three requests in all (the page and its two script files, all Lendro's own), and it still works with the internet switched off after the page has opened. Walked with the keyboard alone: every box and button is reached in reading order with the green outline, and Enter works it out. `tools/offline_check.mjs` still passes for the check.

**Limit**

- The automatic accessibility checker was not run on the new page: the session's safety settings stopped that step. The keyboard walk and the label test were done. The checker should be run on `/coverage-calculator` in the next session that can.
- The tax-return hints name Form 1120-S, Form 1065 and Schedule C. A C corporation's own income tax is not taken off here; the check does that.
- The page carries the same "noindex" line as the rest of the preview, so search engines do not see it until launch.
- The log has no entry for 10 and 11 December (see the last entry).

**Still waiting for KD**

- `STRIPE_KEY` in Cloudflare with four permissions (ninth session's entry of 8 December), then one test purchase and one test refund.
- The legal drafts to the lawyer. Sample returns printed from real tax programs, from accountants.

**Next**

1. KD's test purchase and test refund.
2. With no word from KD: the second free calculator, "how much can I borrow", then global cash flow, on the preview only. Run the accessibility checker on the calculator pages.
3. Phase 5 needs KD: the domain, the lawyer's review, the name check, the live Stripe key, and the yes to go live.

**Questions for KD**

- Has KD stored `STRIPE_KEY` in Cloudflare, and did the test purchase deliver the package? Yes or no.
- May the calculator pages send the same anonymous "visit" signal as the check, so their visits are counted? The page's line would change to "the numbers you type are never sent". Yes or no.

## 14 December 2026, scheduled weekday session: test the privacy claim yourself, and the internet-off test now works

The plan's build rules say the site publishes a one-page guide to testing the privacy claim (switch off the internet, or watch the browser's network panel) and the security policy the pages run under. This was the next task that needs nothing from KD. There were no open issues.

**Found, by running the test the front page invites**

- The front page said: "load this page, switch off your internet, and run the check. It still works." It did not. The part that reads a PDF was fetched only when the first file was added, so with the internet off every return was shown as "not a PDF, or it is damaged". A careful first-time user testing the main claim would have seen the tool fail.
- The wording was also wrong on its own: the check is a second page, so it has to be opened before the internet goes off.
- The counter answered a signal with an empty body on a "204" answer, which the web standard does not allow. The count was added before the answer either way. Whether Cloudflare minded was not checked; the local copy of the service refused it.

**Finished**

- The reader is started when the check opens and kept for every file (`startReader` in `src/app/openPdf.ts`). With the internet off, all four steps now finish with the made-up sample returns, both the kind saved with form fields and the kind printed as text.
- New page at `/proof`, "See for yourself that your documents stay on your computer", linked from every footer and from the front page's privacy section: the two tests step by step, everything the site sends (the step count, and a payment reference if you buy), what is kept on the user's own computer, and the security policy in full. Plain HTML, no script.
- The front page sentence now says what works: open the check, switch off your internet, then add your returns.
- 16 new tests tie each statement on the page to the code (`src/app/proofPage.test.ts`): the policy shown is the one the service sends, the signals listed are the ones it accepts, the browser code calls the network in four known places, no cookie, no outside address. A new network call fails the test until the page says so. 306 tests pass.
- `tools/offline_check.mjs` runs both tests in a real browser: internet off, then network watched. All pass: every request goes to Lendro's own address, and after the page opens the only things sent are the step signals. It is run from outside `npm run check`, like the accessibility checker.
- The counter's empty answers are sent with no body.
- Checked in a browser at desktop, phone and 320 pixels: no sideways scroll, the accessibility checker finds nothing on `/proof`, the front page or `/numbers`.

**Limit**

- Making a package still needs the connection: its code is fetched when asked for, and payment is on Stripe's page. The page says so.
- `/proof` says the host, Cloudflare, sees the internet address of a request and that Lendro's count does not keep it. This sentence should be read by the lawyer with the Privacy page.
- The log has no entry for 10 and 11 December, two weekdays. Why those check-ins left none is not known from here.

**Still waiting for KD**

- `STRIPE_KEY` in Cloudflare with four permissions (ninth session's entry of 8 December), then one test purchase and one test refund.
- The legal drafts to the lawyer. Sample returns printed from real tax programs, from accountants.

**Next**

1. KD's test purchase and test refund.
2. With no word from KD: the free calculators of Phase 5 (debt service coverage first), on the preview only.
3. Phase 5 needs KD: the domain, the lawyer's review, the name check, the live Stripe key, and the yes to go live.

**Question for KD**

- Has KD stored `STRIPE_KEY` in Cloudflare, and did the test purchase deliver the package? Yes or no.

## 9 December 2026, scheduled weekday session: the check works with a keyboard, a screen reader and a small phone

The plan's design rules say the site is usable by everyone (WCAG 2.2 AA: full keyboard use, labelled fields, readable contrast). No session had checked it. There were no open issues, and the rest of Phases 4 and 5 waits for KD.

**Found, by walking every page and step with the keyboard alone, at phone size and at 320 pixels wide, and with an automatic checker**

- On a phone, a tap on a number on the Review step showed nothing: the panel that says where the number came from, and the box to type it in, sit below the whole list. A first-time user tapping "Add" on a missing number would have seen no change.
- After every step change the keyboard's place was lost, and a screen reader said nothing: the tab title was the same on all four steps.
- The same loss of place after "Type the numbers yourself", its Cancel, and removing a file.
- Files that were read, or that need a look, were only shown, not said.
- The front page scrolled sideways at 320 pixels, had no main part marked, and its menu and footer links were under 24 pixels high.
- Contrast, labels and field names were already right. The checker's only findings were the missing main part and the preview bar.

**Finished**

- Review: picking a number moves to its panel, on a phone and with a keyboard. Tab then goes to the amount box. "Back to the list", or Escape, returns to the number. A wrong entry is said aloud and tied to the box.
- Each step has its own tab title ("Check what we read (step 2 of 4) - Lendro"), and a step change moves to the step's heading (`src/app/steps.ts`, `App.tsx`).
- Upload: the keyboard's place is kept when the typing panel opens or closes and when a file is removed. A screen reader hears how many files were read and the name of each one that needs a look.
- Results: the two tables are named as tables, so each figure is read with its year and its line.
- Front page and numbers page: a main part, no sideways scroll at 320 pixels, links at least 44 pixels high, and the same green keyboard outline as the check.
- 17 new tests (`src/app/accessible.test.ts`): the titles, the spoken summary, the bones of each page, and the contrast of every text colour on every light background the site uses. 287 tests pass.
- After the fixes the checker finds nothing on any page or step, at desktop and phone size, and the pages still make no request to any outside address.
- `docs/accessibility.md` lists what is held by tests, what is checked in a browser, and what is open. No new dependency: the checker is run from outside the repository.

**Limit**

- Not yet tried by a person who uses a screen reader. The package PDF is not tagged for screen readers; the Excel file holds the same figures.
- The accessibility statement is a launch page and goes to the lawyer with the other legal pages.

**Still waiting for KD**

- `STRIPE_KEY` in Cloudflare with four permissions (ninth session's entry of 8 December), then one test purchase and one test refund.
- The legal drafts to the lawyer. Sample returns printed from real tax programs, from accountants.

**Next**

1. KD's test purchase and test refund.
2. With no word from KD: the page that shows how to test the privacy claim yourself (in the plan's build rules), then the free calculators of Phase 5.
3. Phase 5 needs KD: the domain, the lawyer's review, the name check, the live Stripe key, and the yes to go live.

**Question for KD**

- Has KD stored `STRIPE_KEY` in Cloudflare, and did the test purchase deliver the package? Yes or no.

## 8 December 2026, twelfth live session: the page "How the numbers are worked out"

**Finished**

- New page at `/numbers`, linked from the footer: each step of the maths in plain words with the made-up sample company as the worked example (cash available, the loan payment, coverage, global coverage, the SBA bars and the bank target with their source and the date checked, the largest loan, debt to worth, and what Lendro never does). It loads no script at all.
- A test works out every figure on the page with the engine and reads the bars from `thresholds.ts`, so the page cannot drift from the maths (`src/engine/numbersPage.test.ts`). It also checks the page makes none of the claims the site must not make.
- Dead links on the front page fixed: "Start with the free check" and "Check my file" go to the check; "See a sample result" opens the check with the sample files already added (`/check?sample=1`).
- Test added: returns typed by hand give the same package as the sample files (1.60x, 1.40x), and the PDF and Excel are made.
- Still placeholders, on purpose: Privacy and Terms (the lawyer reads the drafts first) and Custom solutions.
- 270 tests pass. Checked in a browser at phone size.

**Still waiting for KD**

- `STRIPE_KEY` in Cloudflare with four permissions (ninth session's entry), then one test purchase and one test refund.
- The legal drafts to the lawyer. Sample returns printed from real tax programs, from accountants.

- Answered yes by KD the same day: "Custom solutions" in the footer opens an email to hello@lendro.ai with the subject "Custom solutions", on the front page and on `/numbers`.

## 8 December 2026, eleventh live session: type the numbers yourself

The plan says: "A scan is named as unreadable and its numbers are typed in." Until now an owner with only a scan or a paper copy could not get past the Upload step.

**Finished**

- "Only a paper copy or a scan? Type the numbers yourself" on the Upload step. The owner picks the kind of business and the tax years, and each year is added as a return with no file (`src/app/typed.ts`). It has the same shape as a return read with nothing found, so Review, Loan, Results, the package and "Save this check" need no change.
- Review now says where to look for a number that was not read: the words printed on the form and the line on the 2025 form, for example Form 1120-S, "Compensation of officers" (line 7 on the 2025 form). This also helps when a file was read but one line was not.
- The message for a scan now points to typing.
- Walked through in a browser at phone size: one typed year, five numbers, on to the Loan step.
- 266 tests pass.

**Limit**

- A typed return has no balance sheet and no K-1, so those cross-checks do not run for it. Total assets and wages can still be typed on Review.

**Still waiting for KD**

- `STRIPE_KEY` in Cloudflare with four permissions (ninth session's entry), then one test purchase and one test refund.
- The legal drafts to the lawyer. Sample returns printed from real tax programs, from accountants.

## 8 December 2026, tenth live session: the refund wording, and amounts printed with a dot

**Finished**

- KD said yes: the preview now says "Refund within 30 days, no questions asked" beside the pay button, on the price card, and in a new question "Can I get my money back?". The lawyer still reads the Refunds page before anything goes live.
- Found by testing: many tax programs print whole dollars with a dot after them, "184,200." On a return printed that way, every amount came back empty and the user would have been asked to type all of them. No wrong number, but the tool would have been of no use on those returns.
- Fix: an amount of three digits or more with a dot after it is read (`readAmount` in `src/readers/page.ts`). A numbered point such as "7." is still never an amount. No blank IRS form on file, 2023 to 2026, has text of that shape.
- New test: every printed sample is read with its amounts rewritten five ways (dot after, cents, dollar sign, dollar sign and space, no commas) and must give the same figures (`src/forms/printedAmounts.test.ts`).
- Not handled, and safe: a minus printed after the amount ("41,500-") or angle brackets. Those lines are asked for.
- 263 tests pass.

**Still waiting for KD**

- `STRIPE_KEY` in Cloudflare with four permissions (ninth session's entry), then one test purchase and one test refund.
- The legal drafts to the lawyer. Sample returns printed from real tax programs, from accountants.

## 8 December 2026: the Refunds draft matches the refund button

- The Refunds draft at https://claude.ai/artifact/3PRYndoPZGsxZauG2rZsAf now says what the product does: "Get a refund" on the page, made at once; email only when that page is gone; the download link stops working after a refund. Its open questions are updated. Still a draft for the lawyer, not on the site.
- Checked: the preview was built from the refund commit (`581141c`). `STRIPE_KEY` is still not stored in Cloudflare.

- Answered yes by KD the same day: the refund line is shown beside the pay button on the preview.

## 8 December 2026, ninth live session: the refund button, in Stripe's test mode

KD asked for refunds that happen by themselves, and said go ahead.

**Finished**

- "Get a refund" on the Results step, shown only after a confirmed payment. It asks once ("Your $129 goes back to the card you paid with. The downloads on this page stop working."), then the service asks Stripe to send the whole payment back. Fixed rules, no AI and no person in the middle.
- The rules (`refund` in `worker/pay.js`): the payment must be Lendro's own payment link, paid, and no older than 30 days. The whole amount, once: the browser sends only the session id and never a figure, and Stripe is told to make one refund however often the button is pressed. Only Lendro's own page can call it.
- After a refund the package locks: the link the buyer came back with no longer unlocks the downloads.
- Refunds are counted (a number a day, nothing about the buyer), for the weekly review.
- Tested: 253 tests pass. Walked through in a browser at phone size with Stripe stood in. Not yet tried against Stripe itself: that needs the key below.
- No money can move: the Stripe account is the sandbox, and the service has no key yet.

**What a refund costs** (Stripe's support page, read 8 December 2026): Stripe keeps its processing fee from the original payment. There is no extra fee for refunding a card payment on standard pricing. So a refund costs Lendro the fee on that sale, and the buyer gets the full $129.

**Limit**

- A buyer can download the package and then take the refund. "No questions asked" accepts that. The weekly review watches the refund count.

**Still waiting for KD**

- `STRIPE_KEY` in Cloudflare. The restricted key now needs four permissions: Checkout Sessions: Read, PaymentIntents: Read, Charges: Read, Refunds: Write. Everything else: None. Then one test purchase and one test refund.
- Read the draft pages and pass them to the lawyer. The Refunds draft should now say that the refund is made from the page itself.

**Question for KD**

- Has KD stored `STRIPE_KEY` with the four permissions, and did the test purchase and the test refund work? Yes or no.

## 8 December 2026: KD's yes on refunds

- KD said yes in chat: refunds within 30 days, no questions asked. Nothing changes on the site yet. The lawyer still reviews the wording of the Refunds page before it goes live.

**Question for KD**

- Has KD stored `STRIPE_KEY` in Cloudflare, and did the test purchase deliver the package? Yes or no.

## 8 December 2026, scheduled weekday session: three reading traps that had no test

The plan lists six known reading traps, each to have a test. Three had none: a PDF with a password, a state return saved in the same PDF, and a balance sheet split across pages. There were no open issues, and everything else open in Phases 4 and 5 waits for KD.

**Finished**

- A PDF with a password. Before, the Upload step said "not a PDF, or it has a password". Now a file that needs a password to open gets its own row: "This file has a password", with what to do (open it, print it to a new PDF, add that copy). Lendro never asks for the password. A file that is only locked against editing, which is how many tax programs and client portals save a return, opens as before and reads exactly like the copy with no lock.
- A state return in the same PDF. Found by testing with a made-up state return written as the worst case: it was read as a federal Form 1120-S, with the state's amounts, and in a three-year file it was taken for a fourth return. No real state return has been tried, so this was a risk found, not a report from a user.
- Fix, in two parts. A page that names the federal form it takes amounts from ("federal Form 1120-S, line 22") is a state page and nothing is read from it (`isStatePage` in `src/forms/readFile.ts`). No page of any IRS form on file, 2023 to 2026, says that. And the balance sheet is taken only from a page after page 1 of its return, so a state balance sheet printed before the federal return is not used.
- A state return on its own gets the row "This looks like a state return", with the federal forms to add.
- A balance sheet split across two pages. Tested, no change needed: the lines on the second page are asked for, none is counted as zero, and no total is given. Reading them from the second page is left until a real sample shows how a tax program prints it.
- Checked in a browser at phone size: the four rows read as written above, and the page made no request to any outside address.
- 245 tests pass. No new dependency.

**Limit**

- The state rule rests on wording. A state page that repeats the federal line names and never names a federal form would not be caught by it. Real state returns printed from tax programs are the proof, with the other samples KD asks accountants for.

**Still waiting for KD**

- `STRIPE_KEY` in Cloudflare, then one test purchase (steps in the fourth session's entry of 7 December).
- Read the draft pages and pass them to the lawyer.

**Next**

1. KD's test purchase.
2. Phase 5 needs KD: the domain, the lawyer's review, the name check, the live Stripe key, and the yes to go live.
3. Samples printed from real tax programs, now with a state return among them if an accountant can print one.

**Questions for KD**

- The refunds question is answered: the plan records KD's yes on 8 December to refunds within 30 days, no questions asked. The lawyer still reviews the wording.
- Has KD stored `STRIPE_KEY` in Cloudflare, and did the test purchase deliver the package? Yes or no.

## 7 December 2026, eighth live session: several returns saved as one PDF

**Finished**

- Found by testing: when one PDF held more than one return (three years together, or the business and the personal return), only the first return was read and the rest were dropped without a word. Two years of Form 1040 in one file came back with most lines unread. No wrong number was shown, but the user was not told.
- Fix: every return in a file is now read (`readFiles` in `src/forms/readFile.ts`). A return runs from its own first page to the page before the next return's first page, so its schedules and K-1s stay with it. The Upload step shows one row for each return with its pages, for example "pages 7 to 12", and still counts the file once.
- A second copy of the same return in the file (filing copy and client copy) is left out. A cover sheet, a signature form or a blank form does not start a new return: the first page must hold at least one amount.
- A file with one return reads exactly as before. Checked on every sample file.
- Checked in a browser at phone size with one PDF holding nine documents: six rows, three business years with their K-1s and three personal years.
- 233 tests pass.

**Still waiting for KD**

- `STRIPE_KEY` in Cloudflare, then one test purchase (steps in the fourth session's entry).
- Read the draft pages and pass them to the lawyer.

**Next**

1. KD's test purchase.
2. Phase 5 needs KD: the domain, the lawyer's review, the name check, the live Stripe key, and the yes to go live.
3. Samples printed from real tax programs are still the real proof of the reading rules (KD asks accountants).

**Questions for KD**

- Yes or no: refunds are 30 days, no questions asked?
- Has KD stored `STRIPE_KEY` in Cloudflare, and did the test purchase deliver the package? Yes or no.

## 7 December 2026, seventh live session: returns printed smaller or larger than the form

**Finished**

- A return printed with "fit to page" comes out a little smaller than the form. Tested at 95, 88, 80, 70, 60 and 110 percent. Before: at 88 and 80 percent two Schedule C lines went to "ask the user" (safe); at 70 percent several K-1 and balance sheet lines did too.
- Fix: each page is put back to the form's real size before any rule reads it (`atFormSize` in `src/readers/page.ts`). The size is measured from how wide the printed text is: 7.5 inches on every IRS form on file, 2023 to 2026. Every printed sample now reads exactly the same at all six sizes (`src/forms/printedSize.test.ts`).
- One real defect fixed: when a liability line on the balance sheet could not be read, the reader still gave a "total liabilities" made of the lines it did read (214,500 where the true figure was 341,500). The Review step already ignored it, so no user saw it, but the reader now gives no total until every line is read. Both balance sheet readers.
- A page printed so large that its top is cut off is not recognised and the user is told so. That is the right answer.
- 225 tests pass.

**Still waiting for KD**

- `STRIPE_KEY` in Cloudflare, then one test purchase (steps in the fourth session's entry).
- Read the draft pages and pass them to the lawyer.

**Next**

1. KD's test purchase.
2. Phase 5 needs KD: the domain, the lawyer's review, the name check, the live Stripe key, and the yes to go live.
3. Samples printed from real tax programs are still the real proof of the reading rules (KD asks accountants).

**Questions for KD**

- Yes or no: refunds are 30 days, no questions asked?
- Has KD stored `STRIPE_KEY` in Cloudflare, and did the test purchase deliver the package? Yes or no.

## 7 December 2026, sixth live session: the source line on Review, and draft legal pages

**Finished**

- The Review step now shows the words printed on the form line a number came from, read from the user's own PDF, beside the amount: for example "14 Depreciation from Form 4562 not claimed on Form 1125-A or elsewhere on return (attach Form 4562)". The lines around it are not shown.
- First drafts of the Terms, Privacy and Refunds pages, with open questions for the lawyer, KD and the accountant: https://claude.ai/artifact/3PRYndoPZGsxZauG2rZsAf. They are drafts only. They are not on the site, and nothing goes on lendro.ai until a lawyer has reviewed them and KD says yes. Each one describes what the product does today.
- 190 tests pass.

**Still waiting for KD**

- `STRIPE_KEY` in Cloudflare, then one test purchase (steps in the fourth session's entry).
- Read the draft pages and pass them to the lawyer.

**Next**

1. KD's test purchase.
2. Phase 5 needs KD: the domain, the lawyer's review, the name check, the live Stripe key, and the yes to go live.
3. Without KD: samples printed from real tax programs are still needed to prove the reading rules on them (KD asks accountants for these, as the plan says).

**Questions for KD**

- Yes or no: refunds are 30 days, no questions asked?
- Has KD stored `STRIPE_KEY` in Cloudflare, and did the test purchase deliver the package? Yes or no.

## 7 December 2026, fifth live session: the Form 4562 cross-check

**Finished**

- Form 4562 is read: its total, line 22, from a return's own file or dropped on its own (`src/forms/f4562.ts`). With form fields or printed as text.
- The cross-check from the approved design: when a year has one Form 4562 and its total differs from the depreciation on the return, the Review step, the Results questions and the package all say so, for example "For 2025, depreciation is 41,500 on Form 1120-S and 43,900 on Form 4562. The check uses 41,500." It never changes a number. With several Forms 4562 for one year, nothing is said, because they cannot be matched to one line.
- The sample files now include a made-up 2025 Form 4562 totalling 43,900, as in the design, so the sample shows the cross-check.
- 188 tests pass. Checked in a real browser with the sample files.

**Decided not to build now**

- Schedule E page 2 (income from partnerships and S corporations). For the owner of the business being checked, that income is the same money the check already counts from the business return, so adding it would count it twice. Telling the user's own business apart from their other ones needs the business names matched. The "Another business you own" block on the Loan step covers other businesses for now.

**Still waiting for KD**

- `STRIPE_KEY` is not stored in Cloudflare yet (checked 8 December, 01:19 UTC), so the preview says "Payments are not switched on yet." Steps are in the fourth session's entry below.

**Next**

1. KD's test purchase, once the key is stored.
2. The picture of the source lines on the Review step.
3. Phase 5 preparation that needs no yes: the words for the terms, privacy and refund pages, as drafts for KD and the lawyer.

**Questions for KD**

- Has KD stored `STRIPE_KEY` in Cloudflare, and did the test purchase deliver the package? Yes or no.

## 7 December 2026, fourth live session: the payment step, in Stripe's test mode

KD said the Stripe account is open and connected, in sandbox. Everything below is test mode: no real money can be taken.

**Finished**

- In Stripe's sandbox ("Lendro.AI sandbox"): the product "Lendro full package" at $129, one payment, and a payment link that sends the buyer back to the preview. No tax is collected, as the plan's tax table says. KD's accountant confirms that before live.
- The service has two new addresses. `/pay` sends the user on to Stripe's page. `/paid` asks Stripe whether a checkout session was paid, and answers yes only for a complete, paid session from Lendro's own payment link that is no more than 30 days old. 19 tests cover it.
- The Results step now has "Get the full package, $129" for a user's own files. Their numbers are held in their own browser while they pay. Back from Stripe, the step says the payment is confirmed and offers the PDF and the Excel file, made on their computer. After a download the held numbers are cleared, and there is a "Delete them from this browser now" button.
- Tested in a real browser with Stripe stood in for: pay, come back, download both files, numbers cleared, and the not-paid and not-set-up messages. 182 tests pass.

**Waiting for KD: one secret**

- The service cannot ask Stripe anything until KD stores a Stripe key in Cloudflare. Until then the preview says "Payments are not switched on yet." Steps for KD:
  1. In the Stripe sandbox: Developers, API keys, create a restricted key. Give it one permission: Checkout Sessions, Read. Copy the key (it starts `rk_test_`).
  2. In Cloudflare: Workers and Pages, `lendro-preview`, Settings, Variables and secrets, Add. Type: Secret. Name: `STRIPE_KEY`. Value: the key.
- Then KD makes one test purchase on the preview with Stripe's test card 4242 4242 4242 4242, any future date and any CVC.

**Known limits**

- One payment unlocks the downloads for 30 days and is not tied to one set of numbers, so a buyer could make a package for a second business in that time.
- The receipt is Stripe's own email receipt. KD switches customer emails on in Stripe's settings.

**Still needs KD's yes before live**

- Going live on lendro.ai, the live Stripe key and payment link, the refund terms (30 days, no questions asked), and the lawyer's and accountant's checks.

**Next**

1. KD's test purchase.
2. The Form 4562 cross-check and Schedule E page 2.

**Questions for KD**

- Has KD stored `STRIPE_KEY` in Cloudflare, and did the test purchase deliver the package? Yes or no.

## 7 December 2026, third live session: Save this check, and the K-1s put to use

**Finished**

- "Save this check" on the Results step writes the user's numbers, changes and loan answers to a small file on their computer (about 11 KB for the sample). "Open a saved check" on the Upload step reads it back to the same answer. The file holds no page of a tax return, and it is never sent anywhere. A file that is not a saved check, or is damaged, is refused whole. An opened check is never treated as the free sample, so the sample package cannot be had for other numbers by editing a saved file.
- The K-1s are now used. Each owner's share, share of income and cash taken out is kept for each year. The K-1s are checked against the return: when they cover the whole business and add up to a different income, the Review step says so. When an S corporation's K-1 is for part of the business, it says the check counts the whole business and one owner's household for now.
- A new lender question: when the owners took out more cash than the business earned in a year. It is asked only when the K-1s on file cover the whole business.
- Tested in a real browser: save, reopen, a wrong file refused. 167 tests pass.

**Not built yet**

- Payment, receipts and the unlock after payment. They need KD's payment account and KD's yes.
- Schedule E page 2 (income from other businesses) in the household figures.
- The picture of source lines on Review, and the Form 4562 cross-check.

**Next**

1. The Form 4562 cross-check: depreciation on page 1 against Form 4562.
2. Schedule E page 2.
3. The payment step, once KD has set up the payment account.

**Questions for KD**

- Has KD opened the Stripe account for Lendro, as the plan's checklist asks before Phase 4? Yes or no. The keys go in the hosting account, never in a session.

## 7 December 2026, second live session: Form 1065 connected, the package files

**Finished**

- Form 1065 is connected to the check. The Upload step names it, Review and Results use it, and a plain note says that a partnership has more than one owner and the check counts one owner's household for now.
- Phase 4 has started. The full package is built as data once (`src/package/model.ts`) and drawn twice from it: a three-page PDF (`src/package/pdf.ts`) and an Excel file with four sheets (`src/package/xlsx.ts`). Summary, three-year spread with a source for every line, loans after closing, points to raise, this year so far, figures the borrower changed, and the lending rules with their sources.
- In the Excel file the calculated lines are real formulas. Opened and recalculated in LibreOffice, they give the same figures: 1.60x, 1.40x, debt to worth 0.95x, payment 12,939.76.
- The package matches the approved design's two package pages for the sample company. Tests read the made PDF back and check its figures page by page.
- On the preview, the Results step offers "See the sample package" as PDF and Excel, only when every file loaded is one of the made-up sample files. With a user's own files it says the package cannot be bought yet. Both downloads are made on the user's computer. Tested in a real browser: no request left the site.
- A business name box was added to the Loan step, for the package.
- 159 tests pass.

**Not built yet**

- Payment, receipts and the unlock after payment. They need KD: the payment account, its keys kept in the hosting account, and the yes to take money.
- The package's Form 4562 note and the picture of source lines on Review.
- "Save this check".

**Next**

1. Use the 1120-S K-1 and Schedule E page 2 in the household figures.
2. "Save this check" as a small file on the user's computer.
3. The payment step, once KD has set up the payment account.

**KD's answers, 7 December 2026, in chat**

- Yes: KD will add hello@lendro.ai to the lendro.ai mailbox before launch.
- Yes: $36,000 a year stays as the starting figure for household living costs.
- Yes: the sample package stays downloadable on the preview, for the made-up sample files only.

**Questions for KD**

- None open.

## 7 December 2026, scheduled weekday session: Form 1065 and its K-1

**Finished**

- The reader for Form 1065, the partnership return: `src/forms/f1065.ts` (page 1), `src/forms/f1065ScheduleL.ts` (balance sheet), `src/forms/f1065K1.ts` (the partner's K-1) and `src/forms/f1065Return.ts` (a whole dropped file). It reads returns saved with form fields and returns printed as plain text.
- From page 1: gross receipts (1a), guaranteed payments to partners (10), interest (15), depreciation (16c) and ordinary business income (23). From the K-1: the partner's share of profit at the end of the year (item J), box 1, total guaranteed payments (box 4c) and cash distributions (box 19, code A).
- A made-up partnership sample with a truth file: Harbor Street Bakery LLC with two made-up partners, 60% and 40%. `tools/make_sample_1065.py` makes the return and both K-1s, and checks that they add up.
- Hand-worked answers in the tests: cash available 184,200 + 41,500 + 22,800 = 248,500. Total liabilities at the end of the year 41,200 + 38,500 + 22,400 + 15,000 + 196,600 = 313,700. The two K-1s add up to the return: 110,520 + 73,680 = 184,200 and 60,000 + 36,000 = 96,000.
- Blank Forms 1065 for 2023, 2024 and 2025, and blank K-1s for 2023 to 2026, all read as empty with every line found.
- Reading traps tested: lines 16b and 16c share a row, and an empty 16c is never filled from 16b; a loss in brackets is negative; a share over 100% is asked about; box 19 counts only code A.
- 22 new tests. `npm run check` passes.

**Build decisions made in this session**

- Owners' wages for a partnership are guaranteed payments to partners (line 10), the same way officer compensation is used for a corporation. They are not added back into the business's cash.
- Depreciation is line 16c, the amount taken on page 1. Depreciation inside cost of goods sold (16b) is not added back, which matches how Form 1120-S is read and keeps the cash figure on the careful side.
- Partners' capital is not counted as a liability. Loans from partners are.
- The balance sheet rules for Form 1065 sit in their own file and repeat some of `scheduleL.ts`, because the live session asked for no other reader to be touched. The two can be joined later.

**Not done, on purpose**

- Form 1065 is not yet connected to the front door (`src/forms/readFile.ts`), the year figures or the Review step, so the preview still says "Form 1065 can't be read yet". Those files belong to today's live session. Connecting it is a small step: `isF1065File`, `readF1065Return` and `cashAvailableFromPartnership` are ready.

**Next**

1. Connect Form 1065 to the front door, the year figures and the Review step, and change the Upload wording.
2. Use the 1120-S K-1 and Schedule E page 2 in the household figures.
3. Phase 3 leftovers from the entry below, then Phase 4.

**Questions for KD**

- None new. The two questions in the entry below are still open.

## 7 December 2026, live session with KD watching: work in progress

**Read this first if you are the scheduled weekday session.** A live session is building right now and will push to `dev` for several hours. To avoid doing the same task twice:

- The live session is doing: joining the three 1120-S readers into one result, returns saved as text on the page, Form 1120, and Form 1040 with Schedules C and E.
- The scheduled session takes: **Form 1065 and its K-1** (a made-up sample with a truth file, and the reader, in new files `src/forms/f1065*.ts`). Touch no other reader. Run `git pull --rebase origin dev` before pushing.

**Finished so far**

- "Who is behind Lendro?" reworded on KD's instruction: no "small company", no name.
- One result for a whole 1120-S file (`readF1120SReturn`), and the cash-available rule in the engine (`src/engine/cashAvailable.ts`).
- Returns printed as plain text, with no form fields, now read too (`src/readers/textRows.ts`). The rule that matters: a line number printed on an empty line is never read as an amount. `tools/flatten_samples.py` makes a printed-text copy of every sample.
- Form 1120 (C corporation): page 1 and the balance sheet, with a made-up sample. Cash available takes off the corporation's own income tax: 184,200 + 41,500 + 22,800 - 38,682 = 209,818. The balance sheet reader is now shared (`src/forms/scheduleL.ts`).
- Form 1040, Schedule C and Schedule E, with a made-up sole proprietor who rents out one property. These forms are read by the small label beside each box plus the line's words (`src/forms/cells.ts`). Tested on the 2025 and 2026 layouts: the 2026 forms renumber total tax to 24a and move a Schedule E total to page 2, and both are handled.
- A front door for dropped files (`src/forms/readFile.ts`): it names the return, a scan, or an unsupported file. A partnership return is recognised and waits for its reader.
- From a file to the check's answer (`src/forms/yearFigures.ts`), tested end to end: the sample 1120-S file gives the design's 1.60 and 1.40.
- Phase 3 has started. The Upload step works in the browser at `/check` on the preview: choose or drop PDFs, or try the made-up sample files. Each file is read on the user's computer and named back ("Form 1120-S, tax year 2025"). A scan, a file that is not a PDF and an unsupported form each get a plain message. Tested in a real browser on a desktop and a phone width: no request left the site except the anonymous counter.
- The service now serves every built file itself, so the check page, its script and the PDF worker all carry the same security headers.
- Design choice: the "A business I'm buying" button from the design is left out for now, because KD decided the first version is for owners.
- The made-up sample company now covers three years, on three different years of IRS forms: its Form 1120-S and K-1 for 2023, 2024 and 2025, and the owner's Form 1040 for each year (`tools/make_sample_three_years.py`). Blank 2023 and 2024 forms were downloaded from irs.gov through KD's Chrome. Every form is tested on the 2023, 2024, 2025 and 2026 layouts.
- All four steps of the free check work on the preview at `/check`: Upload, Review, Loan and Results. With the sample files it shows the approved design's figures: 1.60x, 1.40x, largest loan $1.28M, and the same three lender questions. On Review, any number can be corrected or typed, and it is then marked as changed by the user. On Results, the loan can be changed and everything updates.
- The check now counts another business the owner holds (KD's decision 3): its cash is added and its debt payments too, in global coverage only. Hand-worked: 312,000 / 218,677 = 1.43.
- Tested in a real browser at desktop and phone width. No request left the site except the anonymous counter.
- 129 tests pass.

**Not built yet in the free check**

- The Review step shows the form, page and line a number came from, not a picture of the lines around it. The design's "two different amounts" flag (Form 4562 against page 1) is not built.
- "This year so far" is collected on the Loan step and kept for the package. The free check does not use it.
- "Save this check" and the full package box are not built. The Results step says the package cannot be bought yet.

**One slip, fixed**

- Commit `b12f4fe` was pushed with one failing test (the 2026 Schedule C). It was fixed in the next commit a minute later. Pushes are now chained so they cannot run after a failed check.

**Build decisions made in this session**

- Owners' wages: officer compensation for a corporation, as in the approved design. For a sole proprietor, the household's wages from Form 1040, because the profit is the owner's pay.
- An interest or depreciation box left empty on Schedule C counts as none. On a corporation's return an empty line is asked for.

**Next**

1. Form 1065 and its K-1 (the scheduled session's task).
2. The 1120-S K-1 and Schedule E page 2 are not yet used in the household figures.
3. Phase 3 leftovers listed above, then Phase 4: the PDF and Excel package.

**Questions for KD**

- Will KD add hello@lendro.ai to the lendro.ai mailbox before launch? Yes or no.
- The Loan step starts household living costs at $36,000 a year, as in the approved design, and tells the user to replace it. Keep that starting figure? Yes or no.

## 6 December 2026, ninth session: the K-1 reader, and blank forms sorted by year

**Finished**

- The reader for Schedule K-1 (Form 1120-S): `src/forms/f1120sK1.ts`. It finds the owner's share of the business (box G), ordinary business income (box 1) and distributions (box 16, code D). On a K-1 the words sit above the amount, not beside it, so it has its own rule for that.
- A made-up K-1 for the one owner of Harbor Street Bakery, with a truth file: 100% share, 184,200 income (the same as line 22 of the return), 120,000 distributions. `tools/make_sample_1120s_k1.py` makes it.
- Tested: the sample matches its truth file, blank 2025 and 2026 K-1s read as empty, and it is not confused with the return, a partnership K-1 or a 1040. 54 tests pass.

**A correction to the fifth entry**

- That entry called the blank forms "2025". Six of them were the 2026 versions: Form 1040, Schedules 1, C and E, and both K-1s. No test result was wrong because of it. The 2025 versions of those six are now downloaded as well, through KD's Chrome, and the blanks are kept in `irs-blank/2025` and `irs-blank/2026`.

**Next**

1. A second 1120-S sample saved as text on the page, and the reader for that kind.
2. Samples and readers for 1040, 1065 and 1120.
3. Join the three 1120-S readers into one result for the check.

**Questions for KD**

- Is the "Who is behind Lendro?" wording right as written? Yes or no.
- Will KD add hello@lendro.ai to the lendro.ai mailbox before launch? Yes or no.

## 6 December 2026, eighth session: Cloudflare linked, who is behind Lendro

**Finished**

- Cloudflare now builds the preview from this repository. KD signed Chrome in to GitHub as kaushaldevda7 and said to go ahead. The Cloudflare GitHub app was given access to this repository (it already had one other), and the Worker `lendro-preview` is connected to branch `dev` with build command `npm ci && npm run build:worker` and deploy command `npx wrangler deploy`. Builds for other branches are off, so `main` is never built.
- The front page has the "Who is behind Lendro?" question again. KD's instruction: describe the experience, give no name. It says Lendro Inc. builds loan software for lenders.
- The footer has a contact address: hello@lendro.ai.

**Next**

1. The K-1 for Form 1120-S.
2. A second 1120-S sample saved as text on the page, and the reader for that kind.
3. Samples and readers for 1040, 1065 and 1120.

**Questions for KD**

- Is the "Who is behind Lendro?" wording right as written? Yes or no.
- hello@lendro.ai does not receive mail until it is added to the lendro.ai mailbox. Will KD add it before launch? Yes or no.

## 6 December 2026, seventh session: the balance sheet reader

**Finished**

- The made-up sample return now has its balance sheet (Schedule L, page 4) filled in, and the truth file holds it: total assets 612,400 and total liabilities 298,700 at the end of the year, 598,100 and 321,500 at the beginning.
- The Schedule L reader: `src/forms/f1120sScheduleL.ts`. It finds total assets and the six liability lines by the words printed on each row, takes the beginning and end of year columns, and adds the liability lines into total liabilities, which is not a line on the form.
- Tested against the sample and its truth file: every line matches, and equity comes to 313,700 with 0.95 debt to worth, as in the approved design. A blank balance sheet reads as empty with no total. 49 tests pass.

**Not finished**

- Cloudflare is not linked to this repository yet. The GitHub page that asks for permission showed the account "kd-honorcapital", not "kaushaldevda7", which owns this repository. The request was cancelled and nothing was authorised.

**Next**

1. The K-1 for Form 1120-S.
2. A second 1120-S sample saved as text on the page, and the reader for that kind.
3. Samples and readers for 1040, 1065 and 1120.

**Questions for KD**

- Should Cloudflare be linked through the GitHub account kaushaldevda7? If yes, Chrome needs to be signed in to GitHub as that account first.
- What should "Who is behind Lendro?" say, and which contact email goes in the footer?

## 6 December 2026, sixth session: the first form reader

**Finished**

- The Form 1120-S reader for returns saved with form fields: `src/readers` and `src/forms/f1120s.ts`. It finds gross receipts, officer compensation, interest, depreciation and ordinary business income by the words printed on each row, not by field names or line numbers, and records where each number came from.
- Tested against the made-up sample return and its truth file: every line matches, and the three add-backs give the design's 248,500. A blank form reads as empty, not zero. A Form 1065 is not taken for a 1120-S. 46 tests pass.
- `wrangler.jsonc` and `npm run build:worker`, so Cloudflare can build the preview from this repository. A dry run bundles cleanly.

**Next**

1. The balance sheet lines (Schedule L) and the K-1 for Form 1120-S.
2. A second 1120-S sample saved as text on the page, and the reader for that kind.
3. Samples and readers for 1040, 1065 and 1120.

**Questions for KD**

- What should "Who is behind Lendro?" say, and which contact email goes in the footer?

## 6 December 2026, fifth session: sample return and the front page

**Finished**

- Blank 2025 IRS forms are in `tests/fixtures/irs-blank`: 1040 with Schedules 1, C and E, 1120-S with its K-1, 1065 with its K-1, 1120 and 4562. KD's Chrome downloaded them from irs.gov, because a build session cannot reach irs.gov.
- First made-up sample return: `tests/fixtures/returns/harbor-street-bakery-1120s-2025-form-fields.pdf`, with its expected values beside it in a `.truth.json` file. `tools/make_sample_1120s.py` makes it and checks that the return adds up. The field names were matched to form lines by where they sit on the page. That same matching is how the form-field reader will work.
- The front page from design v3 is now the real `index.html`, with a banner saying the check is not working yet. Three things were taken out: the broker plan line, the "Who is behind Lendro?" question and the contact email, because the first is off the roadmap and the other two were unfilled placeholders. The buyer question now says the first version is for owners.
- The preview shows the front page: https://lendro-preview.lendro.workers.dev. Checked in a browser.

**Not done, and why**

- The preview was uploaded by hand through the Cloudflare connector. It leaves out a few links that lead nowhere yet, so it is not byte for byte the repository's build. Linking Cloudflare to this repository fixes that for good.
- Inter, the design's typeface, is not loaded yet, so the page uses the device's own font. Self-hosting the font is a small task.
- Samples for the other forms, and a second 1120-S saved as text on the page instead of form fields.

**Next**

1. The form-field reader for Form 1120-S, tested against the sample and its truth file.
2. Samples for 1040, 1065 and 1120.
3. Link Cloudflare to the repository so every push rebuilds the preview.

**Questions for KD**

- May Claude link Cloudflare to this GitHub repository in the Cloudflare dashboard, through Chrome? It asks GitHub to give Cloudflare read access to this one repository.
- What should "Who is behind Lendro?" say, and which contact email goes in the footer?

## 6 December 2026, fourth session: the counter and the first preview

**Finished**

- The anonymous counter, in `worker/`. `signal.js` accepts only a step name from a fixed list, plus a form name and tax year from fixed lists for file events. Anything else is refused, so no document, name or number can be sent. 41 tests pass.
- Cloudflare, in KD's account: the workers.dev name `lendro`, a D1 database `lendro-counts` with one table, and a Worker `lendro-preview` that serves the built page and the counter. It was put up through the Cloudflare connector, not from this repository, so it is not yet tied to pushes.
- Preview: https://lendro-preview.lendro.workers.dev. Tested from a browser: the page loads, a good signal is counted, a signal carrying an extra number is refused. The test counts were deleted.
- The checklist of claims on the current site is in the plan for KD to tick. It covers the front page and the platform page.

**Not done, and why**

- Made-up sample returns. The blank IRS forms cannot be downloaded from a build session: irs.gov is not reachable from here. They need to come in another way, such as KD adding irs.gov to the allowed sites, or attaching the four PDFs.
- The preview is not rebuilt on each push. Tying Cloudflare to the repository is a step in the Cloudflare dashboard.
- The rest of the current site's pages have not been read for claims.

**Next**

1. Sample returns, once the blank forms are available.
2. The form readers (Phase 2), starting with Form 1120-S.
3. Read the remaining pages of the current site for claims.

**Questions for KD**

- May build sessions download the blank forms from irs.gov? Yes means adding irs.gov to the allowed sites in Claude's settings, or attaching the PDFs.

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
