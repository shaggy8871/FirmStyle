import {createHash} from 'node:crypto';
import {PDFDocument} from 'pdf-lib';

const digest = bytes => createHash('sha256').update(bytes).digest('hex');

export async function printChecker(model, bookBytes, packBytes, pdfBytes, reviews) {
  let pages, pdfError;
  if (pdfBytes) {
    try { pages = (await PDFDocument.load(pdfBytes)).getPageCount(); }
    catch (error) { pdfError = error.message; }
  }
  return (rule, scope, positions) => {
    const ws = model.workbook.getWorksheet(scope.sheet);
    const setup = ws.pageSetup;
    const areas = (setup.printArea || '').split('&&').filter(Boolean).map(area => {
      const [start, end=start] = area.replaceAll('$','').split(':');
      return [ws.getCell(start), ws.getCell(end)];
    });
    const excluded = positions.filter(address => {
      const cell = ws.getCell(address);
      return ws.getRow(cell.row).hidden || ws.getColumn(cell.col).hidden ||
        (areas.length && !areas.some(([a,b]) => a.row<=cell.row && cell.row<=b.row && a.col<=cell.col && cell.col<=b.col));
    });
    if (excluded.length) return {status:'fail', detail:'Required cells excluded from printing', evidence:{excluded}};
    if (!pdfBytes || pdfError) return {status:'unverified', detail:pdfError || 'Supply the PDF exported for this worksheet',
      evidence:{fitToPage:setup.fitToPage, fitToWidth:setup.fitToWidth, fitToHeight:setup.fitToHeight}};
    if (pages !== rule.print.pages) return {status:'fail', detail:'Exported page count differs', evidence:{pages,expectedPages:rule.print.pages}};
    const reviewKey = digest(JSON.stringify([digest(bookBytes),digest(packBytes),digest(pdfBytes),scope.id,rule.id,positions]));
    if (reviews[reviewKey] !== true) return {status:'unverified',detail:'Confirm this PDF is the matching sheet export and all required cells are visible',evidence:{pages,reviewKey}};
  };
}
