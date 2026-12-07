"""Fills the blank 2025 Form 1065 and two Schedules K-1 (Form 1065) with made-up numbers, for the made-up sample
company filing as a partnership with two partners.

Run from the repository root:  python3 tools/make_sample_1065.py
Needs pypdf. The field names were matched to form lines by their position on the page.
Nothing here comes from a real business, a real person or a real return.
"""
import json
from pypdf import PdfReader, PdfWriter

BLANK = "tests/fixtures/irs-blank/2025/f1065.pdf"
BLANK_K1 = "tests/fixtures/irs-blank/2025/f1065sk1.pdf"
RETURNS = "tests/fixtures/returns/"
OUT = RETURNS + "harbor-street-bakery-1065-2025-form-fields.pdf"
TRUTH = RETURNS + "harbor-street-bakery-1065-2025.truth.json"
COMPANY = "HARBOR STREET BAKERY LLC (MADE-UP SAMPLE, PARTNERSHIP)"

# form line -> (field name on page 1, value)
LINES = {
    "name": ("f1_04[0]", COMPANY),
    "ein": ("f1_14[0]", "00-0000000"),
    "F": ("f1_16[0]", 612400),
    "I": ("f1_18[0]", "2"),
    "1a": ("f1_19[0]", 1412600),
    "1b": ("f1_20[0]", 0),
    "1c": ("f1_21[0]", 1412600),
    "2": ("f1_22[0]", 621500),
    "3": ("f1_23[0]", 791100),
    "8": ("f1_28[0]", 791100),
    "9": ("f1_29[0]", 268400),
    "10": ("f1_30[0]", 96000),
    "11": ("f1_31[0]", 14200),
    "13": ("f1_33[0]", 72000),
    "14": ("f1_34[0]", 31700),
    "15": ("f1_35[0]", 22800),
    # Some depreciation sits in cost of goods sold, so lines 16a, 16b and 16c all hold an amount.
    "16a": ("f1_36[0]", 47900),
    "16b": ("f1_37[0]", 6400),
    "16c": ("f1_38[0]", 41500),
    "18": ("f1_40[0]", 9600),
    "19": ("f1_41[0]", 18300),
    "21": ("f1_43[0]", 32400),
    "22": ("f1_44[0]", 606900),
    "23": ("f1_45[0]", 184200),
}

# Schedule L, page 6: line -> (beginning of year field, end of year field, beginning value, end value)
SCHEDULE_L = {
    "14": ("f6_87[0]", "f6_89[0]", 598100, 612400),
    "15": ("f6_91[0]", "f6_93[0]", 44800, 41200),
    "16": ("f6_95[0]", "f6_97[0]", 37900, 38500),
    "17": ("f6_99[0]", "f6_101[0]", 24300, 22400),
    "19a": ("f6_107[0]", "f6_109[0]", 20000, 15000),
    "19b": ("f6_111[0]", "f6_113[0]", 214500, 196600),
    "21": ("f6_119[0]", "f6_121[0]", 256600, 298700),
    "22": ("f6_123[0]", "f6_125[0]", 598100, 612400),
}
LIABILITY_LINES = ["15", "16", "17", "19a", "19b"]
TOTAL_LIABILITIES = {"beginningOfYear": 341500, "endOfYear": 313700}
DISTRIBUTIONS = 142100

# The two made-up partners: share of profit, loss and capital, and guaranteed payments for their work.
PARTNERS = [
    {"file": "partner-one", "name": "SAMPLE PARTNER ONE (MADE-UP PERSON)", "percent": 60, "guaranteed": 60000},
    {"file": "partner-two", "name": "SAMPLE PARTNER TWO (MADE-UP PERSON)", "percent": 40, "guaranteed": 36000},
]


def show(value):
    return f"{value:,}" if isinstance(value, int) else value


# The made-up return must add up the way a real one does.
n = {k: v for k, (_, v) in LINES.items() if isinstance(v, int)}
assert n["1c"] == n["1a"] - n["1b"]
assert n["3"] == n["1c"] - n["2"]
assert n["8"] == n["3"]
assert n["16c"] == n["16a"] - n["16b"]
assert n["22"] == sum(n[k] for k in ["9", "10", "11", "13", "14", "15", "16c", "18", "19", "21"])
assert n["23"] == n["8"] - n["22"]
assert sum(SCHEDULE_L[k][2] for k in LIABILITY_LINES) == TOTAL_LIABILITIES["beginningOfYear"]
assert sum(SCHEDULE_L[k][3] for k in LIABILITY_LINES) == TOTAL_LIABILITIES["endOfYear"]
for column in (2, 3):
    assert SCHEDULE_L["14"][column] == SCHEDULE_L["22"][column]
    assert SCHEDULE_L["21"][column] == SCHEDULE_L["14"][column] - sum(SCHEDULE_L[k][column] for k in LIABILITY_LINES)
# Partners' capital: what they had, plus the year's income, less what they took out.
assert SCHEDULE_L["21"][3] == SCHEDULE_L["21"][2] + n["23"] - DISTRIBUTIONS
assert sum(p["percent"] for p in PARTNERS) == 100
assert sum(p["guaranteed"] for p in PARTNERS) == n["10"]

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

k1_truths = []
for partner in PARTNERS:
    income = n["23"] * partner["percent"] // 100
    distributions = DISTRIBUTIONS * partner["percent"] // 100
    assert income * 100 == n["23"] * partner["percent"]
    assert distributions * 100 == DISTRIBUTIONS * partner["percent"]
    fields = {
        "f1_6[0]": "00-0000000",                    # A  partnership's EIN
        "f1_7[0]": COMPANY,                         # B  partnership's name
        "f1_9[0]": "000-00-0000",                   # E  partner's identifying number
        "f1_10[0]": partner["name"],                # F  partner's name
        "f1_14[0]": str(partner["percent"]),        # J  profit, beginning
        "f1_15[0]": str(partner["percent"]),        # J  profit, ending
        "f1_16[0]": str(partner["percent"]),        # J  loss, beginning
        "f1_17[0]": str(partner["percent"]),        # J  loss, ending
        "f1_18[0]": str(partner["percent"]),        # J  capital, beginning
        "f1_19[0]": str(partner["percent"]),        # J  capital, ending
        "f1_34[0]": show(income),                   # 1  ordinary business income (loss)
        "f1_37[0]": show(partner["guaranteed"]),    # 4a guaranteed payments for services
        "f1_39[0]": show(partner["guaranteed"]),    # 4c total guaranteed payments
        "Line19[0]": "A",                           # 19 code A: cash distributions
        "f1_89[0]": show(distributions),            # 19 amount
    }
    k1 = PdfWriter()
    k1.append(PdfReader(BLANK_K1))
    k1.update_page_form_field_values(k1.pages[0], fields, auto_regenerate=False)
    k1.set_need_appearances_writer(True)
    out = RETURNS + f"harbor-street-bakery-1065-k1-{partner['file']}-2025-form-fields.pdf"
    with open(out, "wb") as f:
        k1.write(f)
    k1_truths.append({
        "file": partner["file"],
        "profitSharePercent": partner["percent"],
        "ordinaryBusinessIncome": income,
        "guaranteedPayments": partner["guaranteed"],
        "distributions": distributions,
    })
assert sum(k["ordinaryBusinessIncome"] for k in k1_truths) == n["23"]
assert sum(k["distributions"] for k in k1_truths) == DISTRIBUTIONS

truth = {
    "form": "1065", "taxYear": 2025, "madeUp": True,
    "lines": {k: v for k, (_, v) in LINES.items()},
    "scheduleL": {k: {"beginningOfYear": b, "endOfYear": e} for k, (_, _, b, e) in SCHEDULE_L.items()},
    "totalLiabilities": TOTAL_LIABILITIES,
    "k1s": k1_truths,
}
with open(TRUTH, "w") as f:
    json.dump(truth, f, indent=2)
    f.write("\n")
print("wrote", OUT, "two K-1s and", TRUTH)
