"""Fills the blank 2025 Form 1120-S with made-up numbers for Harbor Street Bakery LLC.

Run from the repository root:  python3 tools/make_sample_1120s.py
Needs pypdf. The field names were matched to form lines by their position on page 1.
Nothing here comes from a real business or a real return.
"""
import json
from pypdf import PdfReader, PdfWriter

BLANK = "tests/fixtures/irs-blank/2025/f1120s.pdf"
OUT = "tests/fixtures/returns/harbor-street-bakery-1120s-2025-form-fields.pdf"
TRUTH = "tests/fixtures/returns/harbor-street-bakery-1120s-2025.truth.json"

# form line -> (field name, value)
LINES = {
    "name": ("f1_4[0]", "HARBOR STREET BAKERY LLC (MADE-UP SAMPLE)"),
    "ein": ("f1_13[0]", "00-0000000"),
    "F": ("f1_15[0]", 612400),
    "1a": ("f1_17[0]", 1412600),
    "1b": ("f1_18[0]", 0),
    "1c": ("f1_19[0]", 1412600),
    "2": ("f1_20[0]", 621500),
    "3": ("f1_21[0]", 791100),
    "6": ("f1_24[0]", 791100),
    "7": ("f1_25[0]", 96000),
    "8": ("f1_26[0]", 268400),
    "9": ("f1_27[0]", 14200),
    "11": ("f1_29[0]", 72000),
    "12": ("f1_30[0]", 31700),
    "13": ("f1_31[0]", 22800),
    "14": ("f1_32[0]", 41500),
    "16": ("f1_34[0]", 9600),
    "18": ("f1_36[0]", 18300),
    "20": ("f1_38[0]", 32400),
    "21": ("f1_39[0]", 606900),
    "22": ("f1_40[0]", 184200),
}

# Schedule L, page 4: line -> (beginning of year field, end of year field, beginning value, end value)
SCHEDULE_L = {
    "15": ("f4_78[0]", "f4_80[0]", 598100, 612400),
    "16": ("f4_82[0]", "f4_84[0]", 44800, 41200),
    "17": ("f4_86[0]", "f4_88[0]", 37900, 38500),
    "18": ("f4_90[0]", "f4_92[0]", 24300, 22400),
    "20": ("f4_98[0]", "f4_100[0]", 214500, 196600),
    "27": ("f4_126[0]", "f4_128[0]", 598100, 612400),
}

def show(value):
    return f"{value:,}" if isinstance(value, int) else value

# The made-up return must add up the way a real one does.
n = {k: v for k, (_, v) in LINES.items() if isinstance(v, int)}
assert n["1c"] == n["1a"] - n["1b"]
assert n["3"] == n["1c"] - n["2"]
assert n["6"] == n["3"]
assert n["21"] == sum(n[k] for k in ["7", "8", "9", "11", "12", "13", "14", "16", "18", "20"])
assert n["22"] == n["6"] - n["21"]

assert sum(SCHEDULE_L[k][2] for k in ["16", "17", "18", "20"]) == 321500
assert sum(SCHEDULE_L[k][3] for k in ["16", "17", "18", "20"]) == 298700

reader = PdfReader(BLANK)
writer = PdfWriter()
writer.append(reader)
writer.update_page_form_field_values(
    writer.pages[0], {field: show(value) for field, value in LINES.values()}, auto_regenerate=False
)
page4 = {}
for begin_field, end_field, begin, end in SCHEDULE_L.values():
    page4[begin_field] = show(begin)
    page4[end_field] = show(end)
writer.update_page_form_field_values(writer.pages[3], page4, auto_regenerate=False)
writer.set_need_appearances_writer(True)
with open(OUT, "wb") as f:
    writer.write(f)

truth = {"form": "1120-S", "taxYear": 2025, "madeUp": True, "lines": {k: v for k, (_, v) in LINES.items()},
         "scheduleL": {k: {"beginningOfYear": b, "endOfYear": e} for k, (_, _, b, e) in SCHEDULE_L.items()},
         "totalLiabilities": {"beginningOfYear": 321500, "endOfYear": 298700}}
with open(TRUTH, "w") as f:
    json.dump(truth, f, indent=2)
    f.write("\n")
print("wrote", OUT, "and", TRUTH)
