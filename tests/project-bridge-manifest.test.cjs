const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const load = require('../scripts/creative-bridge/continuity-loader.cjs');
const file = 'src/lib/project-bridge/manifest.ts';
const mod = { exports: {} };
const code = ts.transpileModule(fs.readFileSync(file,'utf8'), {
  compilerOptions: { module:ts.ModuleKind.CommonJS, target:ts.ScriptTarget.ES2022 },
}).outputText;
new Function('require','module','exports',code)(id => {
  if (id === 'server-only') return {};
  assert.equal(id, './policy');
  return load('src/lib/project-bridge/policy.ts');
},mod,mod.exports);

test('manifest reads a version in stable pages and refuses a partial export', async () => {
  const files = Array.from({length:1001}, (_,i) => ({path:String(i).padStart(4,'0'),sha256:'a'.repeat(64),size:2}));
  const calls = [];
  const query = { select:() => query, eq:(_field,id) => { assert.equal(id,'version'); return query; },
    order:column => { assert.equal(column,'path'); return query; },
    range:(first,last) => { calls.push([first,last]); return Promise.resolve({data:files.slice(first,last+1),error:null}); } };
  const db = { from:table => { assert.equal(table,'os_project_files'); return query; } };
  assert.deepEqual(await mod.exports.loadVersionManifest(db,'version',1001),files);
  assert.deepEqual(calls,[[0,249],[250,499],[500,749],[750,999],[1000,1000]]);
  assert.equal(await mod.exports.loadVersionManifest(db,'version',1002),null);
});
