const key = (r, c) => [r, c].join(',');
const coordinates = k => k.split(',').map(Number);
export function address(k) {
  let [r,c] = coordinates(k), col = '';
  while (c) {
    c--;
    col = String.fromCharCode(65 + c % 26) + col;
    c = Math.floor(c / 26);
  }
  return col + r;
}
function parse(a) {
  const [, letters, digits] = /^([A-Z]+)(\d+)$/.exec(a);
  const col = [...letters].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0);
  return [+digits, col];
}
function rectangle(start,end) {
  const [r,c] = start, [rr,cc] = end;
  if (r < 1 || c < 1 || rr > 1048576 || cc > 16384 || rr < r || cc < c)
    throw Error('Invalid or reversed Excel range');
  if ((rr-r+1)*(cc-c+1) > 250000) throw Error('Range exceeds 250,000 cell limit');
  const out = [];
  for(let row=r;row<=rr;row++)
    for(let col=c;col<=cc;col++) out.push(key(row,col));
  return out;
}
export const norm = v => typeof v === 'string' ? v.trim().toLowerCase() : v;
const directions = {left:[0,-1],right:[0,1],up:[-1,0],down:[1,0]};
export function resolver(selectors, ranges, cell) {
  const cache = new Map(), active = new Set();
  function matches(k,p) {
    const value = cell(k);
    return p.text_in ? value.kind === 'text' && p.text_in.some(t => norm(t) === norm(value.value)) : value.kind !== 'blank';
  }
  function single(name) {
    const found = get(name);
    if(found.length !== 1) throw Error(name + ' must select exactly one cell');
    return coordinates(found[0]);
  }
  function run(op,x) {
    switch(op) {
      case 'range': {
        if(!Object.hasOwn(ranges,x)) throw Error('Unknown range ' + x);
        const [a,b=a] = ranges[x].split(':');
        return rectangle(parse(a),parse(b));
      }
      case 'match': {
        const hits = get(x.from).filter(k => matches(k,x.where));
        if(x.count.exact !== undefined ? hits.length !== x.count.exact : hits.length < x.count.min)
          throw Error('Expected ' + JSON.stringify(x.count) + ' matches, found ' + hits.length);
        return hits;
      }
      case 'offset':
      case 'scan': {
        const [dr,dc] = directions[x.direction];
        const bounds = op === 'scan' ? new Set(get(x.within)) : null;
        return get(x.from).map(k => {
          let [r,c] = coordinates(k);
          if(!bounds) {
            r += dr*x.distance; c += dc*x.distance;
            return rectangle([r,c],[r,c])[0];
          }
          while(bounds.has(key(r+=dr,c+=dc))) if(matches(key(r,c),x.where)) return key(r,c);
          throw Error('Scan found no match from ' + address(k));
        });
      }
      case 'span': return rectangle(single(x.from),single(x.through));
      case 'union': return x.flatMap(get);
      case 'intersect': {
        const rows = new Set(get(x.rows_of).map(k=>coordinates(k)[0]));
        const cols = new Set(get(x.columns_of).map(k=>coordinates(k)[1]));
        if(rows.size * cols.size > 250000) throw Error('Intersection exceeds 250,000 cells');
        return [...rows].flatMap(r=>[...cols].map(c=>key(r,c)));
      }
    }
  }
  function get(name) {
    if(active.has(name)) throw Error('Selector cycle at ' + name);
    if(!Object.hasOwn(selectors,name)) throw Error('Unknown selector ' + name);
    if(!cache.has(name)) {
      active.add(name);
      try {
        const [op,x] = Object.entries(selectors[name])[0];
        cache.set(name,[...new Set(run(op,x))]);
      } catch(err) { cache.set(name,err); }
      finally { active.delete(name); }
    }
    const value = cache.get(name);
    if(value instanceof Error) throw value;
    return value;
  }
  return {get,single};
}
