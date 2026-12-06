# Lendro loan package tool

A self-serve tool for US small business owners applying for a loan. It reads the owner's own tax return PDFs inside their browser, lets them check every number against the form line it came from, and shows what a lender will see: the coverage ratios, the largest loan the cash flow supports, and the questions a lender is likely to ask.

The check is free. The full package, a PDF and an Excel file in the format lenders use, costs $129.

Tax returns and typed numbers never leave the user's computer. The reading is done with fixed rules, not an AI model.

## Status

Phase 1 of 6: foundation. Nothing is live. The newest entry in `docs/log.md` says where things stand.

## Where things are

| Path | What it holds |
| --- | --- |
| `CLAUDE.md` | The rules every working session follows |
| `docs/plan-summary.md` | A snapshot of the plan and of KD's decisions |
| `docs/architecture.md` | How the product is put together, and why |
| `docs/log.md` | A dated entry for every working session |
| `src/engine` | The maths: pure functions, each with tests |
| `tests/fixtures` | Made-up sample returns. Never real ones |
| `index.html` | The page that is served. Blank until Phase 3 |

## Commands

| Command | What it does |
| --- | --- |
| `npm ci` | Installs the pinned tools |
| `npm run check` | Type check, tests and build. Must pass before every push |
| `npm test` | Tests only |
| `npm run dev` | Serves the page on this computer |

## Branches

`dev` is the working branch. `main` is the live branch, and only KD merges into it.
