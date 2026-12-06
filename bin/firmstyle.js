#!/usr/bin/env node
import {parseArgs} from 'node:util';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {evaluate} from '../src/engine.js';

const hash = v => createHash('sha256').update(v).digest('hex');
function python(script,args,input) {
  const path = fileURLToPath(new URL('../scripts/'+script,import.meta.url));
  const run = spawnSync(process.env.FIRMSTYLE_PYTHON || 'python3',[path,...args],{
    input,encoding:'utf8',maxBuffer:128*1024*1024,timeout:120000});
  if(run.error || run.status!==0) throw Error(run.error?.message || run.stderr.trim() || 'Python adapter failed');
  return JSON.parse(run.stdout);
}
try {
  const {positionals,values} = parseArgs({allowPositionals:true,options:{
    inputs:{type:'string'},pdf:{type:'string'},review:{type:'string'},help:{type:'boolean'}}});
  if(values.help || positionals.length!==2) {
    console.log('firmstyle WORKBOOK.xlsx PACK.yaml [--inputs inputs.json] [--pdf NEW.pdf] [--review approval.json]');
    process.exit(values.help?0:2);
  }
  const [book,pack] = positionals;
  const model = python('read.py',[book,pack]);
  const jsonFile = path => path ? JSON.parse(readFileSync(path,'utf8')) : {};
  const inputs = jsonFile(values.inputs), review = jsonFile(values.review);
  let exported = false;
  const report = evaluate(model,inputs,(rule,scope,cells)=>{
    try {
      const render = python('render.py',[book,scope.sheet,exported?'':values.pdf || ''],JSON.stringify(cells));
      exported = true;
      if(render.pages!==rule.print.pages || render.excluded.length)
        return {status:'fail',detail:'Page count or printable range differs',evidence:{expectedPages:rule.print.pages,...render}};
      const reviewKey = hash(JSON.stringify([hash(readFileSync(book)),hash(readFileSync(pack)),scope.id,rule.id,cells,render.pixels]));
      if(review[reviewKey]!==true) return {status:'unverified',detail:'Human review required for rendered visibility',evidence:{reviewKey,pages:render.pages}};
    } catch(err) { return {status:'unverified',detail:err.message}; }
  });
  console.log(JSON.stringify(report,null,2));
  process.exitCode = report.verdict==='pass'?0:1;
} catch(err) {
  console.error(JSON.stringify({verdict:'error',detail:err.message}));
  process.exitCode=2;
}
