"""Fills the blank 2025 Form 1040, Schedule C and Schedule E with made-up numbers for a made-up sole proprietor
who also rents out one property.

Run from the repository root:  python3 tools/make_sample_1040.py
Needs pypdf. The field names were matched to form lines by their position on the page.
Nothing here comes from a real person, a real business or a real return.
"""
import json
from pypdf import PdfReader, PdfWriter

BLANKS = "tests/fixtures/irs-blank/2025/"
OUT = "tests/fixtures/returns/sample-owner-{form}-2025-form-fields.pdf"
TRUTH = "tests/fixtures/returns/sample-owner-1040-2025.truth.json"

# Schedule C: line -> (field name, value)
SCHEDULE_C = {
    "name": ("f1_1[0]", "SAMPLE OWNER (MADE-UP PERSON)"),
    "ssn": ("f1_2[0]", "000000000"),
    "A": ("f1_3[0]", "BAKERY"),
    "C": ("f1_5[0]", "HARBOR STREET BAKERY (MADE-UP SAMPLE, SOLE PROPRIETOR)"),
    "1": ("f1_10[0]", 412600),
    "2": ("f1_11[0]", 0),
    "3": ("f1_12[0]", 412600),
    "4": ("f1_13[0]", 181500),
    "5": ("f1_14[0]", 231100),
    "7": ("f1_16[0]", 231100),
    "13": ("f1_22[0]", 12400),
    "16a": ("f1_25[0]", 6300),
    "16b": ("f1_26[0]", 2900),
    "20b": ("f1_31[0]", 24000),
    "25": ("f1_37[0]", 9800),
    "26": ("f1_38[0]", 68200),
    "27b": ("f1_39[0]", 14100),
    "28": ("f1_41[0]", 137700),
    "29": ("f1_42[0]", 93400),
    "31": ("f1_46[0]", 93400),
}

# Schedule E, page 1, one rental property in column A: line -> (field name, value)
SCHEDULE_E = {
    "name": ("f1_1[0]", "SAMPLE OWNER (MADE-UP PERSON)"),
    "ssn": ("f1_2[0]", "000000000"),
    "1aA": ("f1_3[0]", "1 SAMPLE STREET, SAMPLE TOWN (MADE-UP ADDRESS)"),
    "3": ("f1_16[0]", 28800),
    "9": ("f1_34[0]", 1300),
    "12": ("f1_43[0]", 9400),
    "16": ("f1_55[0]", 4100),
    "18": ("f1_61[0]", 6200),
    "20": ("f1_68[0]", 21000),
    "21": ("f1_71[0]", 7800),
    "23a": ("f1_77[0]", 28800),
    "23c": ("f1_79[0]", 9400),
    "23d": ("f1_80[0]", 6200),
    "23e": ("f1_81[0]", 21000),
    "24": ("f1_82[0]", 7800),
    "26": ("f1_84[0]", 7800),
}

# Form 1040, page 1 and page 2: line -> (field name, value)
PAGE1 = {
    "firstName": ("f1_14[0]", "SAMPLE"),
    "lastName": ("f1_15[0]", "OWNER (MADE-UP PERSON)"),
    "ssn": ("f1_16[0]", "000000000"),
    "1a": ("f1_47[0]", 48000),
    "1z": ("f1_57[0]", 48000),
    "8": ("f1_72[0]", 101200),
    "9": ("f1_73[0]", 149200),
    "10": ("f1_74[0]", 6599),
    "11a": ("f1_75[0]", 142601),
}
PAGE2 = {
    "11b": ("f2_01[0]", 142601),
    "12e": ("f2_02[0]", 31500),
    "13a": ("f2_03[0]", 17360),
    "14": ("f2_05[0]", 48860),
    "15": ("f2_06[0]", 93741),
    "16": ("f2_08[0]", 11536),
    "18": ("f2_10[0]", 11536),
    "22": ("f2_14[0]", 11536),
    "23": ("f2_15[0]", 13197),
    "24": ("f2_16[0]", 24733),
}

def show(value):
    return f"{value:,}" if isinstance(value, int) else value

def numbers(lines):
    return {k: v for k, (_, v) in lines.items() if isinstance(v, int)}

# The made-up return must add up the way a real one does.
c = numbers(SCHEDULE_C)
assert c["3"] == c["1"] - c["2"]
assert c["5"] == c["3"] - c["4"]
assert c["7"] == c["5"]
assert c["28"] == sum(c[k] for k in ["13", "16a", "16b", "20b", "25", "26", "27b"])
assert c["29"] == c["7"] - c["28"]
assert c["31"] == c["29"]
p = {**numbers(PAGE1), **numbers(PAGE2)}
assert p["1z"] == p["1a"]
e = numbers(SCHEDULE_E)
assert e["20"] == e["9"] + e["12"] + e["16"] + e["18"]
assert e["21"] == e["3"] - e["20"]
assert (e["23a"], e["23c"], e["23d"], e["23e"]) == (e["3"], e["12"], e["18"], e["20"])
assert e["24"] == e["21"] and e["26"] == e["24"]
assert p["8"] == c["31"] + e["26"]
assert p["9"] == p["1z"] + p["8"]
assert p["11a"] == p["9"] - p["10"] and p["11b"] == p["11a"]
assert p["14"] == p["12e"] + p["13a"]
assert p["15"] == p["11b"] - p["14"]
assert p["18"] == p["16"] and p["22"] == p["18"]
assert p["24"] == p["22"] + p["23"]

def fill(blank, out, pages):
    writer = PdfWriter()
    writer.append(PdfReader(BLANKS + blank))
    for index, lines in pages.items():
        writer.update_page_form_field_values(
            writer.pages[index], {field: show(value) for field, value in lines.values()}, auto_regenerate=False
        )
    writer.set_need_appearances_writer(True)
    with open(out, "wb") as f:
        writer.write(f)
    print("wrote", out)

fill("f1040.pdf", OUT.format(form="1040"), {0: PAGE1, 1: PAGE2})
fill("f1040sc.pdf", OUT.format(form="schedule-c"), {0: SCHEDULE_C})
fill("f1040se.pdf", OUT.format(form="schedule-e"), {0: SCHEDULE_E})

truth = {
    "form": "1040 with Schedules C and E", "taxYear": 2025, "madeUp": True,
    "form1040": {k: v for k, (_, v) in {**PAGE1, **PAGE2}.items()},
    "scheduleC": {k: v for k, (_, v) in SCHEDULE_C.items()},
    "scheduleE": {k: v for k, (_, v) in SCHEDULE_E.items()},
}
with open(TRUTH, "w") as f:
    json.dump(truth, f, indent=2)
    f.write("\n")
