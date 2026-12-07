import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {PDFDocument} from 'pdf-lib';

function run(name,extra=[]) {
  const r=spawnSync(process.execPath,['bin/firmstyle.js','--workbook','fixtures/'+name+'.xlsx','--rules','packs/print.yaml',...extra],{encoding:'utf8'});
  assert.notEqual(r.status,2,r.stderr);
  return JSON.parse(r.stdout);
}
test('without an export page count remains unverified',()=>{
  assert.equal(run('monthly').findings[0].status,'unverified');
});
test('a cropped print area fails before export',()=>{
  const [f]=run('cropped').findings;
  assert.equal(f.status,'fail');
  assert.ok(f.excluded.includes('N5'));
});
test('counts supplied PDF pages and binds review to identical files',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'firmstyle-print-'));
  try {
    const pdf=join(dir,'supplied.pdf'), approval=join(dir,'review.json');
    const doc=await PDFDocument.create();
    doc.addPage();
    writeFileSync(pdf,await doc.save());
    const args=['--printed-pdf',pdf];
    const [f]=run('monthly',args).findings;
    assert.equal(f.status,'unverified');
    assert.equal(f.pages,1);
    writeFileSync(approval,JSON.stringify({[f.reviewKey]:true}));
    const reviewed=[...args,'--review',approval];
    assert.equal(run('monthly',reviewed).verdict,'pass');
    assert.equal(run('extra-row',reviewed).findings[0].status,'unverified');
    doc.addPage();
    writeFileSync(pdf,await doc.save());
    assert.equal(run('two-pages',reviewed).findings[0].pages,2);
    assert.equal(run('two-pages',reviewed).findings[0].status,'fail');
  } finally { rmSync(dir,{recursive:true,force:true}); }
});
