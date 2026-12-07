"""Fills the blank 2025 Form 1120 with made-up numbers, for the made-up sample company filing as a C corporation.

Run from the repository root:  python3 tools/make_sample_1120.py
Needs pypdf. The field names were matched to form lines by their position on the page.
Nothing here comes from a real business or a real return.
"""
import json
from pypdf import PdfReader, PdfWriter

BLANK = "tests/fixtures/irs-blank/2025/f1120.pdf"
OUT = "tests/fixtures/returns/harbor-street-bakery-1120-2025-form-fields.pdf"
TRUTH = "tests/fixtures/returns/harbor-street-bakery-1120-2025.truth.json"

# form line -> (field name on page 1, value)
LINES = {
    "name": ("f1_4[0]", "HARBOR STREET BAKERY LLC (MADE-UP SAMPLE, C CORPORATION)"),
    "ein": ("f1_11[0]", "00-0000000"),
    "D": ("f1_13[0]", 612400),
    "1a": ("f1_14[0]", 1412600),
    "1b": ("f1_15[0]", 0),
    "1c": ("f1_16[0]", 1412600),
    "2": ("f1_17[0]", 621500),
    "3": ("f1_18[0]", 791100),
    "11": ("f1_26[0]", 791100),
    "12": ("f1_27[0]", 96000),
    "13": ("f1_28[0]", 268400),
    "14": ("f1_29[0]", 14200),
    "16": ("f1_31[0]", 72000),
    "17": ("f1_32[0]", 31700),
    "18": ("f1_33[0]", 22800),
    "20": ("f1_35[0]", 41500),
    "22": ("f1_37[0]", 9600),
    "24": ("f1_39[0]", 18300),
    "26": ("f1_41[0]", 32400),
    "27": ("f1_42[0]", 606900),
    "28": ("f1_43[0]", 184200),
    "30": ("f1_47[0]", 184200),
    "31": ("f1_48[0]", 38682),
}

# Schedule L, page 6: line -> (beginning of year field, end of year field, beginning value, end value)
SCHEDULE_L = {
    "15": ("f6_74[0]", "f6_76[0]", 598100, 612400),
    "16": ("f6_78[0]", "f6_80[0]", 44800, 41200),
    "17": ("f6_82[0]", "f6_84[0]", 37900, 38500),
    "18": ("f6_86[0]", "f6_88[0]", 24300, 22400),
    "20": ("f6_94[0]", "f6_96[0]", 214500, 196600),
    "28": ("f6_130[0]", "f6_132[0]", 598100, 612400),
}

def show(value):
    return f"{value:,}" if isinstance(value, int) else value

# The made-up return must add up the way a real one does.
n = {k: v for k, (_, v) in LINES.items() if isinstance(v, int)}
assert n["1c"] == n["1a"] - n["1b"]
assert n["3"] == n["1c"] - n["2"]
assert n["11"] == n["3"]
assert n["27"] == sum(n[k] for k in ["12", "13", "14", "16", "17", "18", "20", "22", "24", "26"])
assert n["28"] == n["11"] - n["27"]
assert n["30"] == n["28"]
assert n["31"] == round(n["30"] * 0.21)  # the flat 21% corporate rate
assert sum(SCHEDULE_L[k][2] for k in ["16", "17", "18", "20"]) == 321500
assert sum(SCHEDULE_L[k][3] for k in ["16", "17", "18", "20"]) == 298700

writer = PdfWriter()
writer.append(PdfReader(BLANK))
writer.update_page_form_field_values(
    writer.pages[0], {field: show(value) for field, value in LINES.values()}, auto_regenerate=False
)
page6 = {}
for begin_field, end_field, begin, end in SCHEDULE_L.values():
    page6[begin_field] = show(begin)
    page6[end_field] = show(end)
writer.update_page_form_field_values(writer.pages[5], page6, auto_regenerate=False)
writer.set_need_appearances_writer(True)
with open(OUT, "wb") as f:
    writer.write(f)

truth = {
    "form": "1120", "taxYear": 2025, "madeUp": True,
    "lines": {k: v for k, (_, v) in LINES.items()},
    "scheduleL": {k: {"beginningOfYear": b, "endOfYear": e} for k, (_, _, b, e) in SCHEDULE_L.items()},
    "totalLiabilities": {"beginningOfYear": 321500, "endOfYear": 298700},
}
with open(TRUTH, "w") as f:
    json.dump(truth, f, indent=2)
    f.write("\n")
print("wrote", OUT, "and", TRUTH)
