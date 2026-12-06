import assert from 'node:assert/strict';
import test from 'node:test';
import {regions, statement, multicurrency, workpapers} from '../scripts/examples.js';
import {loadWorkbook} from '../src/workbook.js';
import {evaluate} from '../src/engine.js';
import Ajv from 'ajv';
import {readFileSync} from 'node:fs';

const validate = new Ajv().compile(JSON.parse(readFileSync('packs/schema.json')));
async function lint({wb,pack,inputs}) {
  assert.ok(validate(pack),JSON.stringify(validate.errors));
  return evaluate(await loadWorkbook(await wb.xlsx.writeBuffer(),pack),inputs);
}
for(const region of regions) test('statement '+region[0]+' '+region[1],async()=>{
  const sample=statement(region);
  assert.equal((await lint(sample)).verdict,'pass');
  sample.wb.worksheets[0].getCell('C2').numFmt='0.00000000';
  assert.deepEqual((await lint(sample)).findings.map(f=>[f.rule,f.cell]),[['amount-display','C2']]);
});
for(const spec of workpapers) test('FX '+spec[0],async()=>{
  const sample=multicurrency(spec);
  assert.equal((await lint(sample)).verdict,'pass');
  const ws=sample.wb.worksheets[0];
  ws.getCell('C3').numFmt='0.0';
  ws.getCell('D3').numFmt='0.00';
  ws.getCell('E3').value=123;
  const failures=(await lint(sample)).findings.map(f=>f.rule);
  assert.deepEqual(failures,['fx-precision','conversion-formula','format-'+spec[2][1]]);
  ws.getCell('B3').value='XYZ';
  assert.ok((await lint(sample)).findings.some(f=>f.rule==='allowed-codes' && f.cell==='B3'));
});
test('zero cached reporting amount is numeric',async()=>{
  const sample=multicurrency(workpapers[0]);
  sample.wb.worksheets[0].getCell('E2').value={formula:'0*D2',result:0};
  assert.equal((await lint(sample)).verdict,'pass');
});
