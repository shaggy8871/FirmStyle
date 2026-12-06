import {address, norm, resolver} from './select.js';

export function evaluate(model, inputs, printCheck) {
  const {pack} = model, findings = [];
  for(const items of [pack.rules, pack.scopes]) {
    if(new Set(items.map(x=>x.id)).size !== items.length) throw Error('Duplicate rule or scope ID');
  }
  for(const scope of pack.scopes) {
    const sheet = model.sheets[scope.sheet];
    const add = (rule,status,detail,extra={}) => findings.push({scope:scope.id,sheet:scope.sheet,rule,status,detail,...extra});
    if(!sheet) { add(null,'fail','Required worksheet missing'); continue; }
    const cell = k => sheet.cells[k] ?? model.default;
    const {get,single} = resolver(pack.selectors,scope.ranges,cell);
    const causes = new Set();
    for(const rule of pack.rules) {
      try {
        if(rule.print) {
          const positions = get(rule.print.target).map(address);
          const result = printCheck(rule,scope,positions);
          if(result) add(rule.id,result.status,result.detail,result.evidence);
          continue;
        }
        if(rule.order) {
          const axis = rule.order.axis === 'row' ? 0 : 1;
          const positions = rule.order.selectors.map(s=>single(s)[axis]);
          if(positions.some((v,i)=>i>0 && v<=positions[i-1])) add(rule.id,'fail','Headings out of order');
          continue;
        }
        const {target,expect} = rule.cells;
        const selected = get(target);
        if(expect.coverage_input) {
          const expected = inputs[expect.coverage_input];
          if(!Array.isArray(expected) || !expected.length || !expected.every(v=>typeof v==='string') ||
            new Set(expected.map(norm)).size!==expected.length) throw Error('Invalid expected coverage input: '+expect.coverage_input);
          const actual = selected.map(k=>norm(cell(k).value)).filter(v=>v!==null);
          if(JSON.stringify([...actual].sort()) !== JSON.stringify(expected.map(norm).sort()))
            add(rule.id,'fail','Period coverage differs',{expected,actual});
          continue;
        }
        if(expect.styles && (sheet.conditional || sheet.inherited)) {
          add(rule.id,'unverified','Sheet contains conditional formatting or inherited row/column styles');
          continue;
        }
        for(const k of selected) {
          const c = cell(k);
          const check = (property,expected,actual,ok) => {
            if(!ok) add(rule.id,'fail',property,{cell:address(k),expected,actual});
          };
          if(expect.styles) for(const [prop,val] of Object.entries(expect.styles))
            check(prop,val,c.styles[prop],c.styles[prop]===val);
          if(c.kind==='uncached' && (expect.kinds || expect.values)) {
            add(rule.id,'unverified','Formula has no cached value',{cell:address(k)});
            continue;
          }
          if(expect.kinds) check('kind',expect.kinds,c.kind,expect.kinds.includes(c.kind));
          if(expect.values) check('value',expect.values,c.value,expect.values.map(norm).includes(norm(c.value)));
          if('formula' in expect) check('formula',expect.formula,c.formula,c.formula===expect.formula);
        }
      } catch(err) {
        if(!causes.has(err)) { causes.add(err); add(rule.id,'fail',err.message); }
        add(rule.id,'blocked','Prerequisite failed: '+err.message);
      }
    }
  }
  return {pack:pack.id,version:pack.version,verdict:findings.length?'not-passed':'pass',findings};
}
