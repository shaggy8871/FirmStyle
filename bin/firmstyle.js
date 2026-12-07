#!/usr/bin/env node
import {parseArgs} from 'node:util';
import {readFileSync} from 'node:fs';
import {parse} from 'yaml';
import Ajv from 'ajv';
import {loadWorkbook} from '../src/workbook.js';
import {printChecker} from '../src/print.js';
import {evaluate} from '../src/engine.js';

import schema from '../packs/schema.json' with {type: 'json'};
const ajv = new Ajv();
const validate = ajv.compile(schema);
try {
  const {positionals,values} = parseArgs({allowPositionals:true,options:{
    workbook:{type:'string'}, rules:{type:'string'},
    inputs:{type:'string'},'printed-pdf':{type:'string'},review:{type:'string'},help:{type:'boolean'}}});
  const usage = 'firmstyle --workbook WORKBOOK.xlsx --rules PACK.yaml [--inputs inputs.json] [--printed-pdf SHEET-EXPORT.pdf] [--review approval.json]';
  if (values.help) {
    console.log(usage);
    process.exit(0);
  }
  let {workbook, rules} = values;
  if (positionals.length) {
    if (workbook !== undefined || rules !== undefined || positionals.length !== 2) {
      throw Error('Use --workbook and --rules together. Usage: ' + usage);
    }
    [workbook, rules] = positionals;
  }
  if (!workbook || !rules) throw Error('Missing required ' + (!workbook ? '--workbook' : '--rules') + '. Usage: ' + usage);
  const book = readFileSync(workbook), packBytes = readFileSync(rules);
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
