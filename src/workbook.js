import ExcelJS from 'exceljs';

function colour(value) {
  if (!value) return null;
  if (value.argb) return '#' + value.argb.slice(-6).toUpperCase();
  for (const type of ['theme', 'indexed', 'auto']) {
    if (value[type] !== undefined) return [type, value[type], value.tint || 0].join(':');
  }
  return null;
}

function cellRecord(cell) {
  const formula = cell.type === ExcelJS.ValueType.Formula;
  let value = formula ? cell.result : cell.value;
  let kind = typeof value;
  if (value == null) kind = formula ? 'uncached' : 'blank';
  else if (value instanceof Date) { kind = 'date'; value = value.toISOString(); }
  else if (value.error) { kind = 'error'; value = value.error; }
  else if (kind === 'object') { kind = 'text'; value = cell.text; }
  else if (kind === 'string') kind = 'text';
  const {font = {}, fill = {}, alignment = {}, border = {}} = cell;
  const styles = {
    number_format: cell.numFmt || 'General',
    'font.bold': !!font.bold, 'font.italic': !!font.italic,
    'font.name': font.name ?? null, 'font.size': font.size ?? null,
    'font.underline': font.underline === true ? 'single' : font.underline || 'none',
    'font.colour': colour(font.color), 'fill.pattern': fill.pattern || 'none',
    'fill.colour': colour(fill.fgColor), 'alignment.horizontal': alignment.horizontal || 'general',
    'alignment.vertical': alignment.vertical || 'bottom', 'alignment.wrap': !!alignment.wrapText,
    'alignment.indent': alignment.indent || 0,
  };
  for (const edge of ['left','right','top','bottom']) {
    styles['border.' + edge + '.style'] = border[edge]?.style || 'none';
    styles['border.' + edge + '.colour'] = colour(border[edge]?.color);
  }
  return {value: value ?? null, kind, formula, styles};
}

export async function loadWorkbook(bytes, pack) {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(bytes);
  const sheets = Object.create(null);
  for (const {sheet: name} of pack.scopes) {
    const ws = workbook.getWorksheet(name);
    if (!ws || sheets[name]) continue;
    const cells = Object.create(null);
    let inherited = ws.columns?.some(column => Object.keys(column.style || {}).length) || false;
    // Serialized rows retain explicit styles on blank cells. Non-empty iteration omits them.
    for (const row of ws.model.rows) {
      inherited ||= Object.keys(row.style || {}).length > 0;
      for (const entry of row.cells) {
        const cell = ws.getCell(entry.address);
        cells[[cell.row, cell.col]] = cellRecord(cell);
      }
    }
    sheets[name] = {cells, inherited, conditional: !!ws.conditionalFormattings?.length};
  }
  return {workbook, pack, sheets, default: cellRecord({value:null})};
}
