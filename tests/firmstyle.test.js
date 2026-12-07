import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync, rmSync, writeFileSync, readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {resolver} from '../src/select.js';

function check(name,pack='monthly',extra=[]) {
  const args = ['bin/firmstyle.js','--workbook','fixtures/'+name+'.xlsx','--rules','packs/'+pack+'.yaml','--inputs','packs/year.json',...extra];
  const {status,stdout,stderr} = spawnSync(process.execPath,args,{encoding:'utf8'});
  assert.notEqual(status,2,stderr);
  return {status,...JSON.parse(stdout)};
}

for(const name of ['monthly','extra-row']) test(name+' passes',()=>{
  assert.equal(check(name).status,0);
});
for(const [name,rule,address] of [
  ['border','total-border','D5'],['text-amount','numeric-amounts','C3'],
  ['pennies','whole-dollars','B2'],['bold','expense-heading','A4'],
  ['missing-month','periods',undefined]
]) test(name+' fails at the expected target',()=>{
  const r=check(name);
  assert.equal(r.status,1);
  assert.deepEqual(r.findings.map(f=>[f.rule,f.cell]),[[rule,address]]);
});
test('ambiguous anchor blocks dependants',()=>{
  const r=check('ambiguous');
  assert.equal(r.status,1);
  assert.ok(r.findings.some(f=>f.rule==='total-border' && f.status==='blocked'));
});
test('offset selects blank, bounded scan skips it, union deduplicates',()=>{
  const scopes={origin:'A1',row:'A1:D1'};
  const selectors={anchor:{range:'origin'},row:{range:'row'},
    next:{offset:{from:'anchor',direction:'right',distance:1}},
    found:{scan:{from:'anchor',direction:'right',within:'row',where:{populated:true}}},
    both:{union:['next','found','next']}};
  const {get}=resolver(selectors,scopes,k=>({kind:k==='1,3'?'text':'blank'}));
  assert.deepEqual(get('both'),['1,2','1,3']);
});
test('unknown pack properties are rejected',()=>{
  const dir=mkdtempSync(join(tmpdir(),'firmstyle-'));
  try {
    const path=join(dir,'bad.yaml');
    writeFileSync(path,readFileSync('packs/monthly.yaml','utf8')+'typo: true\n');
    const r=spawnSync(process.execPath,['bin/firmstyle.js','--workbook','fixtures/monthly.xlsx','--rules',path],{encoding:'utf8'});
    assert.equal(r.status,2);
    assert.match(r.stderr,/typo/);
  } finally { rmSync(dir,{recursive:true,force:true}); }
});
