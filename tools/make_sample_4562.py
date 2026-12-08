"""Fills the blank 2025 Form 4562 for the made-up sample company, with a total that differs from the return.

Run from the repository root:  python3 tools/make_sample_4562.py
Needs pypdf. The made-up return shows depreciation of 41,500 on page 1. This made-up Form 4562 totals 43,900,
as in the approved design, so the check has a difference to point out. Nothing here comes from a real business.
"""
import json
from pypdf import PdfReader, PdfWriter

BLANK = "tests/fixtures/irs-blank/2025/f4562.pdf"
OUT = "tests/fixtures/returns/harbor-street-bakery-4562-2025-form-fields.pdf"
TRUTH = "tests/fixtures/returns/harbor-street-bakery-4562-2025.truth.json"
TOTAL = 43900

writer = PdfWriter()
writer.append(PdfReader(BLANK))
writer.update_page_form_field_values(
    writer.pages[0],
    {"f1_1[0]": "HARBOR STREET BAKERY LLC (MADE-UP SAMPLE)", "f1_2[0]": "BAKERY", "f1_3[0]": "00-0000000"},
    auto_regenerate=False,
)
writer.update_page_form_field_values(writer.pages[1], {"f2_2[0]": f"{TOTAL:,}"}, auto_regenerate=False)  # line 22, total
writer.set_need_appearances_writer(True)
with open(OUT, "wb") as f:
    writer.write(f)
with open(TRUTH, "w") as f:
    json.dump({"form": "4562", "taxYear": 2025, "madeUp": True, "line22Total": TOTAL}, f, indent=2)
    f.write("\n")
print("wrote", OUT)
