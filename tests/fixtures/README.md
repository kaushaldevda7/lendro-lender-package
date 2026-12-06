# Test files

Only made-up data goes here. No real tax return, client file or client workbook, in whole or in part, redacted or not.

Sample returns are official blank IRS forms filled with made-up numbers, and sample or practice returns printed from tax programs. The made-up company is Harbor Street Bakery LLC.

`irs-blank` holds official blank forms from irs.gov. `returns` holds those forms filled with made-up numbers, each with a `.truth.json` file of the values a reader must find.

Blank forms are kept by tax year, because a form's layout can change from one year to the next:

- `irs-blank/2025`: Forms 1040 (with Schedules 1, C and E), 1065 and its K-1, 1120, 1120-S and its K-1, and 4562.
- `irs-blank/2026`: Form 1040 (with Schedules 1, C and E), and the K-1s for Forms 1065 and 1120-S. The rest are added when the IRS publishes them.

A build session cannot reach irs.gov, so KD's Chrome downloads the forms from irs.gov and they are copied in from there.
