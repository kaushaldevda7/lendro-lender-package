"""Makes a second copy of each made-up sample return with no form fields: every typed value becomes plain text
printed on the page, the way a return looks after "Print to PDF".

Run from the repository root, after the make_sample tools:  python3 tools/flatten_samples.py
Needs pypdf. The truth files stay the same, because the numbers are the same.
"""
import glob
from pypdf import PdfReader, PdfWriter

for src in sorted(glob.glob("tests/fixtures/returns/*-form-fields.pdf")):
    out = src.replace("-form-fields.pdf", "-printed-text.pdf")
    writer = PdfWriter()
    writer.append(PdfReader(src))
    for page in writer.pages:
        values = {}
        for annotation in page.get("/Annots", []):
            annotation = annotation.get_object()
            if annotation.get("/FT") == "/Tx" and annotation.get("/V"):
                values[annotation["/T"]] = str(annotation["/V"])
        if values:
            writer.update_page_form_field_values(page, values, auto_regenerate=False, flatten=True)
    writer.remove_annotations(subtypes="/Widget")
    if "/AcroForm" in writer.root_object:
        del writer.root_object["/AcroForm"]
    with open(out, "wb") as f:
        writer.write(f)
    print("wrote", out)
