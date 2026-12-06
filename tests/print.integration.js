import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,rmSync,writeFileSync,statSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
function run(name,extra=[]) {
  const r=spawnSync(process.execPath,['bin/firmstyle.js','fixtures/'+name+'.xlsx','packs/print.yaml',...extra],{encoding:'utf8'});
  assert.notEqual(r.status,2,r.stderr);
  return JSON.parse(r.stdout);
}
test('counts actual printed pages',()=>{
  const [f]=run('two-pages').findings;
  assert.equal(f.status,'fail');
  assert.equal(f.pages,2);
});
test('one page with YTD cropped fails',()=>{
  const [f]=run('cropped').findings;
  assert.equal(f.pages,1);
  assert.ok(f.excluded.includes('N5'));
});
test('review applies only to the exact workbook and rendered output',()=>{
  const dir=mkdtempSync(join(tmpdir(),'firmstyle-print-'));
  try {
    const pdf=join(dir,'sample.pdf'), approval=join(dir,'review.json');
    const [f]=run('monthly',['--pdf',pdf]).findings;
    assert.ok(statSync(pdf).size>1000);
    assert.equal(f.status,'unverified');
    writeFileSync(approval,JSON.stringify({[f.reviewKey]:true}));
    assert.equal(run('monthly',['--review',approval]).verdict,'pass');
    assert.equal(run('extra-row',['--review',approval]).findings[0].status,'unverified');
  } finally { rmSync(dir,{recursive:true,force:true}); }
});
