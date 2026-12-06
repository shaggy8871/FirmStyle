#!/usr/bin/env node
import {parseArgs} from 'node:util';
import {readFileSync} from 'node:fs';
import {parse} from 'yaml';
import Ajv from 'ajv';
import {loadWorkbook} from '../src/workbook.js';
import {printChecker} from '../src/print.js';
import {evaluate} from '../src/engine.js';

const schema = JSON.parse(readFileSync(new URL('../packs/schema.json',import.meta.url)));
const ajv = new Ajv();
const validate = ajv.compile(schema);
try {
  const {positionals,values} = parseArgs({allowPositionals:true,options:{
    inputs:{type:'string'},'printed-pdf':{type:'string'},review:{type:'string'},help:{type:'boolean'}}});
  if(values.help || positionals.length!==2) {
    console.log('firmstyle WORKBOOK.xlsx PACK.yaml [--inputs inputs.json] [--printed-pdf SHEET-EXPORT.pdf] [--review approval.json]');
    process.exit(values.help?0:2);
  }
  const book = readFileSync(positionals[0]), packBytes = readFileSync(positionals[1]);
  const pack = parse(packBytes.toString());
  if (!validate(pack)) throw Error(JSON.stringify(validate.errors));
  const model = await loadWorkbook(book,pack);
  const jsonFile = path => path ? JSON.parse(readFileSync(path,'utf8')) : {};
  const checker = await printChecker(model,book,packBytes,values['printed-pdf'] && readFileSync(values['printed-pdf']),jsonFile(values.review));
  const report = evaluate(model,jsonFile(values.inputs),checker);
  console.log(JSON.stringify(report,null,2));
  process.exitCode = report.verdict==='pass'?0:1;
} catch(error) {
  console.error(JSON.stringify({verdict:'error',detail:error.message}));
  process.exitCode=2;
}
