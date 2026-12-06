"""Fills the blank 2025 Schedule K-1 (Form 1120-S) with made-up numbers for the owner of Harbor Street Bakery LLC.

Run from the repository root:  python3 tools/make_sample_1120s_k1.py
Needs pypdf. The field names were matched to the form's boxes by their position on the page.
Nothing here comes from a real business, a real person or a real return.
"""
import json
from pypdf import PdfReader, PdfWriter

BLANK = "tests/fixtures/irs-blank/2025/f1120ssk.pdf"
OUT = "tests/fixtures/returns/harbor-street-bakery-1120s-k1-2025-form-fields.pdf"
TRUTH = "tests/fixtures/returns/harbor-street-bakery-1120s-k1-2025.truth.json"
RETURN_TRUTH = "tests/fixtures/returns/harbor-street-bakery-1120s-2025.truth.json"

ALLOCATION_PERCENT = 100
ORDINARY_BUSINESS_INCOME = 184200
DISTRIBUTIONS = 120000

# One owner with all the shares, so box 1 must equal line 22 of the made-up return.
with open(RETURN_TRUTH) as f:
    assert json.load(f)["lines"]["22"] == ORDINARY_BUSINESS_INCOME

FIELDS = {
    "f1_06[0]": "00-0000000",                                   # A  corporation's EIN
    "f1_07[0]": "HARBOR STREET BAKERY LLC (MADE-UP SAMPLE)",    # B  corporation's name
    "f1_11[0]": "000-00-0000",                                  # E  shareholder's identifying number
    "f1_12[0]": "SAMPLE OWNER (MADE-UP PERSON)",                # F1 shareholder's name
    "f1_16[0]": str(ALLOCATION_PERCENT),                        # G  current year allocation percentage
    "f1_21[0]": f"{ORDINARY_BUSINESS_INCOME:,}",                # 1  ordinary business income (loss)
    "f1_80[0]": "D",                                            # 16 code D: distributions
    "f1_81[0]": f"{DISTRIBUTIONS:,}",                           # 16 amount
}

reader = PdfReader(BLANK)
writer = PdfWriter()
writer.append(reader)
writer.update_page_form_field_values(writer.pages[0], FIELDS, auto_regenerate=False)
writer.set_need_appearances_writer(True)
with open(OUT, "wb") as f:
    writer.write(f)

truth = {
    "form": "1120-S K-1",
    "taxYear": 2025,
    "madeUp": True,
    "allocationPercent": ALLOCATION_PERCENT,
    "ordinaryBusinessIncome": ORDINARY_BUSINESS_INCOME,
    "distributions": DISTRIBUTIONS,
}
with open(TRUTH, "w") as f:
    json.dump(truth, f, indent=2)
    f.write("\n")
print("wrote", OUT)
