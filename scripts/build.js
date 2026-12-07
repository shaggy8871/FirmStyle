import {build} from 'esbuild';
import {chmod} from 'node:fs/promises';

await build({
  entryPoints:['bin/firmstyle.js'],
  bundle:true,
  platform:'node',
  format:'esm',
  target:'node20.10',
  outfile:'dist/firmstyle.mjs',
  minify:true,
  legalComments:'eof',
  banner:{js:"import {createRequire as bundledCreateRequire} from 'node:module'; const require = bundledCreateRequire(import.meta.url);"},
});
await chmod('dist/firmstyle.mjs',0o755);
