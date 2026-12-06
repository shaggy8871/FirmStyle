"""Read persisted Excel data and validate the YAML grammar for the Node engine."""
import datetime
import json
import sys
from pathlib import Path

import jsonschema
import openpyxl
import yaml


class UniqueLoader(yaml.SafeLoader):
    pass


def mapping(loader, node):
    result = {}
    for key, val in loader.construct_pairs(node):
        if key in result:
            raise ValueError(f"duplicate YAML key {key}")
        result[key] = val
    return result


UniqueLoader.add_constructor(yaml.resolver.BaseResolver.DEFAULT_MAPPING_TAG, mapping)


def colour(c):
    if c is None:
        return None
    if c.type == "rgb":
        return "#" + c.rgb[-6:].upper()
    return f"{c.type}:{c.value}:{c.tint:g}"


def read_cell(cell, cached):
    value = cached.value if cell.data_type == "f" else cell.value
    kind = "blank" if value is None else "text"
    if isinstance(value, bool):
        kind = "boolean"
    elif isinstance(value, (int, float)):
        kind = "number"
    elif isinstance(value, (datetime.date, datetime.time)):
        kind, value = "date", value.isoformat()
    if cached.data_type == "e" or cell.data_type == "e":
        kind = "error"
    if cell.data_type == "f" and value is None:
        kind = "uncached"
    font, fill, align = cell.font, cell.fill, cell.alignment
    styles = {
        "number_format": cell.number_format,
        "font.bold": bool(font.b), "font.italic": bool(font.i),
        "font.name": font.name, "font.size": font.sz,
        "font.underline": font.u or "none", "font.colour": colour(font.color),
        "fill.pattern": fill.patternType or "none", "fill.colour": colour(fill.fgColor),
        "alignment.horizontal": align.horizontal or "general",
        "alignment.vertical": align.vertical or "bottom",
        "alignment.wrap": bool(align.wrapText), "alignment.indent": align.indent or 0,
    }
    for edge in ("left", "right", "top", "bottom"):
        side = getattr(cell.border, edge)
        styles[f"border.{edge}.style"] = getattr(side, "style", None) or "none"
        styles[f"border.{edge}.colour"] = colour(getattr(side, "color", None))
    return dict(value=value, kind=kind, formula=cell.data_type == "f", styles=styles)


def main():
    filename, pack_file = sys.argv[1:]
    pack = yaml.load(Path(pack_file).read_text(), Loader=UniqueLoader)
    schema = json.loads((Path(__file__).resolve().parents[1] / "packs/schema.json").read_text())
    jsonschema.validate(pack, schema)
    book = openpyxl.load_workbook(filename)
    cached = openpyxl.load_workbook(filename, data_only=True)
    sheets = {}
    for title in dict.fromkeys(scope["sheet"] for scope in pack["scopes"]):
        if title not in book:
            continue
        ws = book[title]
        cells = {}
        for (row, col), cell in ws._cells.items():
            cells[f"{row},{col}"] = read_cell(cell, cached[title].cell(row, col))
        sheets[title] = dict(cells=cells, conditional=bool(len(ws.conditional_formatting)),
                             inherited=any(d.has_style for d in [*ws.row_dimensions.values(), *ws.column_dimensions.values()]))
    from openpyxl.cell import Cell
    default = read_cell(Cell(book.active, row=1, column=1), Cell(book.active, row=1, column=1))
    print(json.dumps(dict(pack=pack, sheets=sheets, default=default,
                          visible=[s.title for s in book.worksheets if s.sheet_state == "visible"])))


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        sys.exit(str(exc))
