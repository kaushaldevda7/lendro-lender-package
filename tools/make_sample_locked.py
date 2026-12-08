"""Makes two locked copies of the made-up sample return, to test what the Upload step says about a PDF with a password.

- ...-password-to-open.pdf: cannot be opened without its password. The password is "bakery".
- ...-password-to-change.pdf: opens without a password, and only editing is locked. Tax programs and client
  portals often save returns this way. It must read exactly like the copy with no lock.

Run from the repository root:  python3 tools/make_sample_locked.py
Needs pikepdf. Nothing here comes from a real business or person.
"""
import pikepdf

RETURNS = "tests/fixtures/returns/"
SOURCE = RETURNS + "harbor-street-bakery-1120s-2025-form-fields.pdf"
LOCKED = "tests/fixtures/locked/"

with pikepdf.open(SOURCE) as pdf:
    pdf.save(LOCKED + "harbor-street-bakery-1120s-2025-password-to-open.pdf",
             encryption=pikepdf.Encryption(user="bakery", owner="bakery-owner", R=6))
    pdf.save(LOCKED + "harbor-street-bakery-1120s-2025-password-to-change.pdf",
             encryption=pikepdf.Encryption(user="", owner="bakery-owner", R=6))
