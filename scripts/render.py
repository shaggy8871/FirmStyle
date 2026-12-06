"""Render unmodified input under a private LibreOffice profile; fingerprint page pixels."""
from pathlib import Path
import hashlib
import json
import shutil
import subprocess
import sys
import tempfile

import fitz
from openpyxl import load_workbook

filename, sheet, destination = sys.argv[1:]
positions = json.load(sys.stdin)
wb = load_workbook(filename)
ws = wb[sheet]
visible = [s.title for s in wb._sheets if s.sheet_state == "visible"]
if visible != [sheet]:
    sys.exit("Per-sheet print attribution requires a single visible sheet in this release")
areas = [a.bounds for a in ws.print_area.ranges] if hasattr(ws.print_area, "ranges") else []
if ws.print_area and not areas:
    from openpyxl.worksheet.print_settings import PrintArea
    areas = [a.bounds for a in PrintArea.from_string(ws.print_area).ranges]
hidden_cols = [(v.min, v.max) for v in ws.column_dimensions.values() if v.hidden]
excluded = []
for coord in positions:
    cell = ws[coord]
    r, c = cell.row, cell.column
    if (ws.row_dimensions[r].hidden or any(a <= c <= b for a,b in hidden_cols)
        or (areas and not any(a <= c <= d and b <= r <= e for a,b,d,e in areas))):
        excluded.append(coord)
with tempfile.TemporaryDirectory() as tmp:
    root = Path(tmp)
    subprocess.run(["soffice", "-env:UserInstallation=" + (root/"profile").as_uri(),
                    "--headless", "--convert-to", "pdf", "--outdir", tmp,
                    str(Path(filename).resolve())], check=True, capture_output=True, timeout=90)
    pdf = root / (Path(filename).stem + ".pdf")
    digest = hashlib.sha256()
    with fitz.open(pdf) as doc:
        for page in doc:
            pix = page.get_pixmap(matrix=fitz.Matrix(2,2), alpha=False)
            digest.update(f"{pix.width}x{pix.height}:".encode())
            digest.update(pix.samples)
        pages = len(doc)
    if destination:
        with open(destination, "xb") as out, open(pdf, "rb") as inp:
            shutil.copyfileobj(inp, out)
    print(json.dumps(dict(pages=pages, excluded=excluded, pixels=digest.hexdigest())))
