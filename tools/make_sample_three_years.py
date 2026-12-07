"""Makes the rest of the made-up sample company's file set, so the sample covers three years like a real loan file:

- Harbor Street Bakery's Form 1120-S and its K-1 for 2024 and 2023 (2025 comes from make_sample_1120s.py)
- the made-up owner's Form 1040 for 2025, 2024 and 2023

Run from the repository root, after the other make_sample tools:  python3 tools/make_sample_three_years.py
Needs pypdf. The numbers are the ones in the approved design. Nothing here comes from a real business or person.

The IRS names the boxes differently from year to year, so boxes are found by where they sit on the page:
the same column and the same place in that column as on the 2025 form, or a name looked up for that year.
"""
import json
from pypdf import PdfReader, PdfWriter

BLANK = "tests/fixtures/irs-blank/{year}/{form}.pdf"
RETURNS = "tests/fixtures/returns/"

# The design's figures for each year.
YEARS = {
    2024: dict(receipts=1502800, compensation=96000, interest=25100, depreciation=44000, income=201300,
               assets=(571300, 598100), payable=(46100, 44800), due_soon=(39200, 37900), other_current=(22300, 24300),
               long_term=(232200, 214500), distributions=130000, personal_tax=38900),
    2023: dict(receipts=1455000, compensation=96000, interest=27400, depreciation=46200, income=181400,
               assets=(548900, 571300), payable=(47400, 46100), due_soon=(40100, 39200), other_current=(21500, 22300),
               long_term=(249000, 232200), distributions=118000, personal_tax=37000),
}
PERSONAL_2025 = dict(compensation=96000, income=184200, personal_tax=36500)

def show(value):
    return f"{value:,}" if isinstance(value, int) else value

def boxes(path, page):
    """Every text box on a page: name -> (left, bottom)."""
    out = {}
    for a in PdfReader(path).pages[page].get("/Annots", []):
        a = a.get_object()
        if a.get("/FT") == "/Tx":
            r = [float(x) for x in a["/Rect"]]
            out[a["/T"]] = (round(min(r[0], r[2])), min(r[1], r[3]))
    return out

def same_place(form, page, names_2025, year):
    """Maps 2025 box names to another year's boxes: the box at the very same spot on the page, or, when the whole
    table has moved up or down, the box in the same column and the same place in that column."""
    def columns(b):
        cols = {}
        for name, (left, bottom) in b.items():
            cols.setdefault(left, []).append((-bottom, name))
        return {left: [n for _, n in sorted(v)] for left, v in cols.items()}
    base = boxes(BLANK.format(year=2025, form=form), page)
    other = boxes(BLANK.format(year=year, form=form), page)
    at = {(left, round(bottom)): name for name, (left, bottom) in other.items()}
    spots = {name: at.get((base[name][0], round(base[name][1]))) for name in names_2025}
    if all(spots.values()):
        return spots
    base_cols, other_cols = columns(base), columns(other)
    out = {}
    for name in names_2025:
        left = base[name][0]
        assert len(base_cols[left]) == len(other_cols[left]), f"{form} {year}: column at {left} has a different number of boxes"
        out[name] = other_cols[left][base_cols[left].index(name)]
    return out

def write(blank, out, pages):
    writer = PdfWriter()
    writer.append(PdfReader(blank))
    for index, values in pages.items():
        writer.update_page_form_field_values(writer.pages[index], {k: show(v) for k, v in values.items()}, auto_regenerate=False)
    writer.set_need_appearances_writer(True)
    with open(out, "wb") as f:
        writer.write(f)
    print("wrote", out)

# 2025 box names, from make_sample_1120s.py: line -> box name.
PAGE1_2025 = {"name": "f1_4[0]", "ein": "f1_13[0]", "F": "f1_15[0]", "1a": "f1_17[0]", "1b": "f1_18[0]", "1c": "f1_19[0]",
              "2": "f1_20[0]", "3": "f1_21[0]", "6": "f1_24[0]", "7": "f1_25[0]", "8": "f1_26[0]", "9": "f1_27[0]",
              "11": "f1_29[0]", "12": "f1_30[0]", "13": "f1_31[0]", "14": "f1_32[0]", "16": "f1_34[0]", "18": "f1_36[0]",
              "20": "f1_38[0]", "21": "f1_39[0]", "22": "f1_40[0]"}
SCHEDULE_L_2025 = {"15": ("f4_78[0]", "f4_80[0]"), "16": ("f4_82[0]", "f4_84[0]"), "17": ("f4_86[0]", "f4_88[0]"),
                   "18": ("f4_90[0]", "f4_92[0]"), "20": ("f4_98[0]", "f4_100[0]"), "27": ("f4_126[0]", "f4_128[0]")}
# K-1 box names looked up for each year: corporation EIN, corporation name, shareholder number, shareholder name,
# box G, box 1, box 16 code, box 16 amount.
K1_BOXES = {
    2024: ("f1_06[0]", "f1_07[0]", "f1_11[0]", "f1_12[0]", "f1_16[0]", "f1_21[0]", "f1_80[0]", "f1_81[0]"),
    2023: ("f1_06[0]", "f1_07[0]", "f1_11[0]", "f1_12[0]", "f1_13[0]", "f1_18[0]", "f1_77[0]", "f1_78[0]"),
}
# Form 1040 box names looked up for each year: first name, last name, then line -> box, page 1 and page 2.
F1040_BOXES = {
    2025: (("f1_14[0]", "f1_15[0]"), {"1a": "f1_47[0]", "1z": "f1_57[0]", "8": "f1_72[0]", "9": "f1_73[0]", "11a": "f1_75[0]"},
           {"11b": "f2_01[0]", "16": "f2_08[0]", "18": "f2_10[0]", "22": "f2_14[0]", "24": "f2_16[0]"}),
    2024: (("f1_04[0]", "f1_05[0]"), {"1a": "f1_32[0]", "1z": "f1_41[0]", "8": "f1_53[0]", "9": "f1_54[0]", "11": "f1_56[0]"},
           {"16": "f2_02[0]", "18": "f2_04[0]", "22": "f2_08[0]", "24": "f2_10[0]"}),
    2023: (("f1_04[0]", "f1_05[0]"), {"1a": "f1_31[0]", "1z": "f1_40[0]", "8": "f1_52[0]", "9": "f1_53[0]", "11": "f1_55[0]"},
           {"16": "f2_02[0]", "18": "f2_04[0]", "22": "f2_08[0]", "24": "f2_10[0]"}),
}

def personal(year, figures):
    names, page1, page2 = F1040_BOXES[year]
    wages, income, tax = figures["compensation"], figures["income"], figures["personal_tax"]
    total = wages + income
    lines = {"1a": wages, "1z": wages, "8": income, "9": total, "11": total, "11a": total, "11b": total,
             "16": tax, "18": tax, "22": tax, "24": tax}
    p1 = {names[0]: "SAMPLE", names[1]: "OWNER (MADE-UP PERSON)"}
    p1.update({box: lines[line] for line, box in page1.items()})
    p2 = {box: lines[line] for line, box in page2.items()}
    write(BLANK.format(year=year, form="f1040"), f"{RETURNS}harbor-street-owner-1040-{year}-form-fields.pdf", {0: p1, 1: p2})
    return {"wages": wages, "totalIncome": total, "adjustedGrossIncome": total, "totalTax": tax}

truth = {"madeUp": True, "years": {}}
truth["years"]["2025"] = {"form1040": personal(2025, PERSONAL_2025)}

for year, y in YEARS.items():
    # Page 1. Cost of goods sold is 44% of receipts; "other deductions" is whatever makes the year's income come out.
    cogs = round(y["receipts"] * 0.44 / 100) * 100
    gross = y["receipts"] - cogs
    fixed = {"7": y["compensation"], "8": 268400, "9": 14200, "11": 72000, "12": 31700, "13": y["interest"],
             "14": y["depreciation"], "16": 9600, "18": 18300}
    other = gross - y["income"] - sum(fixed.values())
    assert other >= 0, year
    lines = {"1a": y["receipts"], "1b": 0, "1c": y["receipts"], "2": cogs, "3": gross, "6": gross, **fixed, "20": other}
    lines["21"] = sum(fixed.values()) + other
    lines["22"] = lines["6"] - lines["21"]
    assert lines["22"] == y["income"]

    amount_boxes = [box for line, box in PAGE1_2025.items() if line not in ("name", "ein", "F")]
    page1 = same_place("f1120s", 0, amount_boxes, year)
    values1 = {page1[PAGE1_2025[line]]: value for line, value in lines.items()}
    # The name box keeps its name in every year. The header's other boxes are not needed by the check.
    values1["f1_4[0]"] = "HARBOR STREET BAKERY LLC (MADE-UP SAMPLE)"

    rows = {"15": y["assets"], "16": y["payable"], "17": y["due_soon"], "18": y["other_current"], "20": y["long_term"], "27": y["assets"]}
    flat = [n for pair in SCHEDULE_L_2025.values() for n in pair]
    page4 = same_place("f1120s", 3, flat, year)
    values4 = {}
    for line, (begin_box, end_box) in SCHEDULE_L_2025.items():
        values4[page4[begin_box]] = rows[line][0]
        values4[page4[end_box]] = rows[line][1]
    write(BLANK.format(year=year, form="f1120s"), f"{RETURNS}harbor-street-bakery-1120s-{year}-form-fields.pdf", {0: values1, 3: values4})

    ein, corp, number, owner, share, box1, code, amount = K1_BOXES[year]
    write(BLANK.format(year=year, form="f1120ssk"), f"{RETURNS}harbor-street-bakery-1120s-k1-{year}-form-fields.pdf",
          {0: {ein: "00-0000000", corp: "HARBOR STREET BAKERY LLC (MADE-UP SAMPLE)", number: "000-00-0000",
               owner: "SAMPLE OWNER (MADE-UP PERSON)", share: "100", box1: y["income"], code: "D", amount: y["distributions"]}})

    liabilities = lambda i: sum(rows[k][i] for k in ["16", "17", "18", "20"])
    truth["years"][str(year)] = {
        "form1120S": {"grossReceipts": y["receipts"], "officerCompensation": y["compensation"], "interest": y["interest"],
                      "depreciation": y["depreciation"], "ordinaryBusinessIncome": y["income"],
                      "cashAvailable": y["income"] + y["depreciation"] + y["interest"]},
        "scheduleL": {"totalAssets": {"beginningOfYear": y["assets"][0], "endOfYear": y["assets"][1]},
                      "totalLiabilities": {"beginningOfYear": liabilities(0), "endOfYear": liabilities(1)}},
        "k1": {"allocationPercent": 100, "ordinaryBusinessIncome": y["income"], "distributions": y["distributions"]},
        "form1040": personal(year, y),
    }

# The balance sheets must join up from one year to the next, and match the design.
t = truth["years"]
assert t["2023"]["scheduleL"]["totalLiabilities"]["endOfYear"] == 339800
assert t["2023"]["scheduleL"]["totalAssets"]["endOfYear"] == 571300
assert t["2024"]["scheduleL"]["totalLiabilities"]["beginningOfYear"] == 339800
assert t["2024"]["scheduleL"]["totalLiabilities"]["endOfYear"] == 321500   # the 2025 return's beginning of year
assert t["2024"]["form1120S"]["cashAvailable"] == 270400 and t["2023"]["form1120S"]["cashAvailable"] == 255000

with open(RETURNS + "harbor-street-three-years.truth.json", "w") as f:
    json.dump(truth, f, indent=2)
    f.write("\n")
