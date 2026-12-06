import ExcelJS from 'exceljs';
import {parse, stringify} from 'yaml';
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {resolve, join} from 'node:path';
import {pathToFileURL} from 'node:url';

const root = new URL('../',import.meta.url);
export const regions = JSON.parse(await readFile(new URL('examples/regions.json',root)));
const template = parse(await readFile(new URL('packs/monthly.yaml',root),'utf8'));
const precisions = {GBP:2, EUR:2, USD:2, JPY:0, KWD:3, CHF:2, CAD:2};
export const workpapers = [
  ['uk-treasury','GBP',['USD','JPY','KWD'],[0.8,0.005,2.6]],
  ['eu-intercompany','EUR',['GBP','CHF','USD'],[1.2,1.05,0.93]],
  ['us-payables','USD',['CAD','EUR','JPY'],[0.7,1.1,0.006]],
];

function amountFormat(digits, literal, placement='prefix') {
  const amount = '#,##0' + (digits ? '.' + '0'.repeat(digits) : '');
  const unit = literal ? '"' + literal + '"' : '';
  const display = placement === 'prefix' ? unit + amount : amount + '" "' + unit;
  return display + ';(' + display + ');"-"';
}
function book() {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'John Ginsberg';
  return wb;
}
export function statement(profile,variant='monthly') {
  const [locale,currency,precision,unit,placement,label] = profile;
  const pack = structuredClone(template);
  pack.id = 'monthly-' + locale;
  const format = amountFormat(precision,unit,placement);
  const styleRule = pack.rules.find(r=>r.id==='whole-dollars');
  styleRule.id='amount-display';
  styleRule.requirement='Display '+currency+' amounts with '+precision+' decimal places';
  styleRule.cells.expect.styles.number_format=format;
  const month = new Intl.DateTimeFormat(locale,{month:'short',timeZone:'UTC',calendar:'gregory'});
  const headings = Array.from({length:12},(_,i)=>month.format(Date.UTC(2026,i,1)));
  const inputs={reporting_headings:[...headings,'YTD']};
  const wb=book(), ws=wb.addWorksheet('P&L');
  ws.views=[{rightToLeft:locale.startsWith('ar-')}];
  ws.pageSetup={orientation:'landscape',paperSize:9,fitToPage:true,fitToWidth:1,fitToHeight:1};
  ws.addRow([label,...inputs.reporting_headings]);
  ws.getColumn(1).width=24;
  const labels=['Revenue','Gross profit','Operating expenses','Net profit'];
  if(variant==='extra-row') labels.splice(3,0,'Travel');
  for(const title of labels) {
    const row=ws.addRow([title]);
    for(let col=2;col<=14;col++) {
      const c=row.getCell(col);
      c.value=col===4 && title==='Net profit'?null:1000.456+row.number*col;
      c.numFmt=format;
      if(title==='Net profit') c.border={bottom:{style:'double'}};
    }
  }
  switch(variant) {
    case 'border': ws.getCell('D5').border={}; break;
    case 'missing-month': ws.spliceColumns(4,1); break;
    case 'text-amount': ws.getCell('C3').value='$1,250.50'; break;
    case 'pennies': ws.getCell('B2').numFmt='#,##0.0000'; break;
    case 'bold': ws.getCell('A4').font={bold:true}; break;
    case 'ambiguous': ws.getCell('A6').value='Net income'; break;
    case 'cropped': ws.pageSetup.printArea='A1:M5'; break;
    case 'two-pages': ws.pageSetup.fitToPage=false; ws.pageSetup.scale=65; ws.getRow(4).addPageBreak(); break;
  }
  return {wb,pack,inputs};
}

export function multicurrency([id,base,currencies,rates]) {
  const wb=book(), ws=wb.addWorksheet('FX');
  const columns=['Reference','Currency','Original amount','Rate: '+base+' per source unit','Reporting amount ('+base+')'];
  ws.addRow(columns);
  ws.columns.forEach((column,i)=>{column.width=[16,12,20,32,28][i];});
  const ranges={references:'A2:A200',codes:'B1',original:'C1',rate:'D1',reporting:'E1'};
  const selectors=Object.fromEntries(Object.keys(ranges).map(key=>[key,{range:key}]));
  selectors.lines={match:{from:'references',where:{populated:true},count:{min:1}}};
  for(const field of ['codes','original','rate','reporting'])
    selectors[field+'Cells']={intersect:{rows_of:'lines',columns_of:field}};
  const rules=[];
  function check(id,target,requirement,expect) {
    rules.push({id,requirement,cells:{target,expect}});
  }
  check('allowed-codes','codesCells','Every reference carries an approved source currency',{values:currencies});
  for(const field of ['original','rate','reporting'])
    check(field+'-numeric',field+'Cells','Require a numeric value',{kinds:['number']});
  check('fx-precision','rateCells','Quote the rate in reporting currency per source unit to six decimals',{styles:{number_format:'0.000000'}});
  const baseFormat=amountFormat(precisions[base],base+' ');
  check('reporting-format','reportingCells','Show reporting amounts in '+base,{styles:{number_format:baseFormat}});
  check('conversion-formula','reportingCells','Require a reporting amount formula',{formula:true});
  currencies.forEach((code,i)=>{
    const source='rows-'+code, target='amount-'+code;
    selectors[source]={match:{from:'codesCells',where:{text_in:[code]},count:{min:1}}};
    selectors[target]={intersect:{rows_of:source,columns_of:'original'}};
    const format=amountFormat(precisions[code],'');
    check('format-'+code,target,'Source amount precision for '+code,{styles:{number_format:format}});
    const n=i+2, amount=[1234,2500,-310][i];
    const row=ws.addRow(['REF-'+n,code,amount,rates[i],{formula:'C'+n+'*D'+n,result:amount*rates[i]}]);
    row.getCell(3).numFmt=format;
    row.getCell(4).numFmt='0.000000';
    row.getCell(5).numFmt=baseFormat;
  });
  return {wb,pack:{id,version:'1.0.0',format:'xlsx',scopes:[{id:'transactions',sheet:'FX',ranges}],selectors,rules},inputs:{}};
}
async function save(out,name,{wb,pack,inputs}) {
  const dir=join(out,name);
  await mkdir(dir,{recursive:true});
  await wb.xlsx.writeFile(join(dir,'workbook.xlsx'));
  await writeFile(join(dir,'rules.yaml'),stringify(pack));
  await writeFile(join(dir,'inputs.json'),JSON.stringify(inputs,null,2)+'\n');
}
if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href===import.meta.url) {
  const out=process.argv[2] || 'examples/generated';
  for(const profile of regions) await save(out,profile[0],statement(profile));
  for(const spec of workpapers) await save(out,spec[0],multicurrency(spec));
  console.log('Wrote '+(regions.length+workpapers.length)+' example packs to '+out);
}
