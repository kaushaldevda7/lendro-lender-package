"""Makes a made-up state return, to test the reading trap "a state return saved in the same PDF as the federal one".

It is not a copy of any state's real form. It is written the way state business returns are worded, and on
purpose it is the worst case for the reader: it repeats the federal line names with different amounts, it has its
own balance sheet with the federal heading, and it names the federal forms it takes amounts from.

Run from the repository root:  python3 tools/make_sample_state.py
Needs reportlab. Nothing here comes from a real business or person.
"""
from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas

OUT = "tests/fixtures/state/made-up-state-s-corporation-return-2025.pdf"
LEFT, RIGHT = 54, 558  # the printed text is 7 inches wide, as on a form

def money(value):
    return f"({-value:,})" if value < 0 else f"{value:,}"

def heading(c, title, sub):
    c.setFont("Helvetica-Bold", 13)
    c.drawString(LEFT, 730, title)
    c.setFont("Helvetica", 9)
    c.drawString(LEFT, 715, sub)
    c.drawRightString(RIGHT, 730, "TAXABLE YEAR 2025")
    c.drawString(LEFT, 696, "Corporation name  Harbor Street Bakery LLC (made-up sample)")
    c.line(LEFT, 690, RIGHT, 690)

def lines(c, rows, top=670, step=18):
    c.setFont("Helvetica", 9)
    y = top
    for label, value in rows:
        c.drawString(LEFT, y, label)
        if value is not None:
            c.drawRightString(RIGHT, y, money(value))
        y -= step

c = canvas.Canvas(OUT, pagesize=letter, invariant=1)
c.setTitle("Made-up state return for tests")

# Side 1: the state's own tax.
heading(c, "State S Corporation Franchise or Income Tax Return", "FORM 100S (made-up state form, for tests only)")
lines(c, [
    ("1 Ordinary income (loss) from trade or business activities, from Schedule F, line 22", 219650),
    ("2 Foreign or domestic tax based on income or profits and state franchise tax deducted", 800),
    ("3 Interest on government obligations", 0),
    ("8 Depreciation and amortization adjustments. Attach the state depreciation schedule", 14200),
    ("14 Net income (loss) after state adjustments", 234650),
    ("21 Tax. 1.5% of line 14, but not less than the minimum franchise tax", 3520),
    ("30 Total tax", 3520),
    ("36 Total payments", 4000),
    ("41 Overpayment", 480),
])
c.showPage()

# Side 2: the state's own income computation, with the federal line names and other amounts.
heading(c, "Schedule F  Computation of Trade or Business Income", "FORM 100S (made-up state form, for tests only)")
lines(c, [
    ("Attach a copy of federal Form 1120-S, U.S. Income Tax Return for an S Corporation, and all schedules.", None),
    ("1a Gross receipts or sales", 1548300),
    ("2 Cost of goods sold", 702100),
    ("3 Gross profit. Subtract line 2 from line 1c", 846200),
    ("6 Total income (loss)", 846200),
    ("7 Compensation of officers", 96000),
    ("8 Salaries and wages", 301500),
    ("11 Rents", 84000),
    ("12 Taxes", 31900),
    ("13 Interest", 22700),
    ("14 Depreciation", 27400),
    ("20 Other deductions", 63050),
    ("21 Total deductions", 626550),
    ("22 Ordinary business income (loss)", 219650),
])
c.showPage()

# Side 3: the state's balance sheet, under the federal heading, with other amounts. It does not name a federal form.
heading(c, "Schedule L  Balance Sheets per Books", "FORM 100S (made-up state form, for tests only)")
c.setFont("Helvetica-Bold", 9)
c.drawRightString(430, 672, "Beginning of tax year")
c.drawString(480, 672, "End of tax year")
c.setFont("Helvetica", 9)
y = 652
for label, begin, end in [
    ("Assets", None, None),
    ("1 Cash", 61000, 74500),
    ("2a Trade notes and accounts receivable", 38200, 41900),
    ("3 Inventories", 27500, 29800),
    ("10a Buildings and other depreciable assets", 512000, 540000),
    ("15 Total assets", 611400, 652700),
    ("Liabilities and Shareholders' Equity", None, None),
    ("16 Accounts payable", 51000, 49900),
    ("17 Mortgages, notes, bonds payable in less than 1 year", 41000, 40200),
    ("18 Other current liabilities", 26000, 27300),
    ("19 Loans from shareholders", 15000, 15000),
    ("20 Mortgages, notes, bonds payable in 1 year or more", 222000, 205000),
    ("21 Other liabilities", 4000, 4100),
    ("22 Capital stock", 10000, 10000),
    ("24 Retained earnings", 242400, 301200),
    ("27 Total liabilities and shareholders' equity", 611400, 652700),
]:
    c.drawString(LEFT, y, label)
    if begin is not None:
        c.drawRightString(430, y, money(begin))
        c.drawRightString(RIGHT, y, money(end))
    y -= 18
c.showPage()

# Side 4: the state's K-1, which names the federal K-1 it starts from.
heading(c, "Schedule K-1 (100S)  Shareholder's Share of Income, Deductions, Credits, etc.", "FORM 100S (made-up state form, for tests only)")
lines(c, [
    ("Part II  Information About the Shareholder", None),
    ("Shareholder's percentage of stock ownership for tax year  100%", None),
    ("Amounts from federal Schedule K-1 (Form 1120-S) are in column (b). State amounts are in column (d).", None),
    ("1 Ordinary business income (loss)", 219650),
    ("4 Interest income", 310),
    ("16d Distributions", 151000),
])
c.showPage()

# Side 5: the state's depreciation schedule, which names the federal form.
heading(c, "Depreciation and Amortization Adjustments", "FORM 3885 (made-up state form, for tests only)")
lines(c, [
    ("1 State depreciation for assets placed in service this year", 9100),
    ("4 State depreciation for assets placed in service in earlier years", 18300),
    ("6 Total state depreciation. Add line 1 and line 4", 27400),
    ("7 Depreciation from federal Form 4562, line 22", 41600),
    ("8 Depreciation adjustment. Subtract line 6 from line 7", 14200),
])
c.showPage()
c.save()
