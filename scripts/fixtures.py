"""Build synthetic workbooks for review. Each variation changes one decision."""
from pathlib import Path
import json
from openpyxl import Workbook
from openpyxl.styles import Border, Side, Font
from openpyxl.worksheet.pagebreak import Break

root = Path(__file__).resolve().parents[1]
periods = json.loads((root/"packs/year.json").read_text())["reporting_headings"]
def make(variant):
    wb = Workbook()
    wb.properties.creator = "John Ginsberg"
    ws = wb.active
    ws.title = "P&L"
    ws.append(["Account", *periods])
    ws.column_dimensions["A"].width = 24
    labels = ["Revenue","Gross profit","Operating expenses","Net profit"]
    if variant == "extra-row":
        labels.insert(3, "Travel")
    for row, label in enumerate(labels, 2):
        ws.cell(row, 1, label)
        for col in range(2,15):
            cell = ws.cell(row,col)
            cell.value = None if col == 4 and label == "Net profit" else 1000.45 + row*col
            cell.number_format = '"$"#,##0;("$"#,##0);"-"'
            if label == "Net profit":
                cell.border = Border(bottom=Side(style="double"))
    ws.sheet_properties.pageSetUpPr.fitToPage = True
    ws.page_setup.orientation = "landscape"
    ws.page_setup.paperSize = ws.PAPERSIZE_A4
    ws.page_setup.fitToWidth = ws.page_setup.fitToHeight = 1
    if variant == "border": ws["D5"].border = Border()
    if variant == "missing-month": ws.delete_cols(4)
    if variant == "text-amount": ws["C3"] = "$1,250.50"
    if variant == "pennies": ws["B2"].number_format = "$#,##0.00"
    if variant == "bold": ws["A4"].font = Font(bold=True)
    if variant == "ambiguous": ws["A6"] = "Net income"
    if variant == "cropped": ws.print_area = "A1:M5"
    if variant == "two-pages":
        ws.sheet_properties.pageSetUpPr.fitToPage = False
        ws.page_setup.scale = 65
        ws.row_breaks.append(Break(id=4))
    wb.save(root/"fixtures"/(variant+".xlsx"))

for name in ["monthly","extra-row","border","missing-month","text-amount","pennies","bold","ambiguous","cropped","two-pages"]:
    make(name)
