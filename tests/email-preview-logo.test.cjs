const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

function load(readFile = fs.promises.readFile) {
  const output = ts.transpileModule(fs.readFileSync('src/lib/comms/email-preview.ts','utf8'), {
    reportDiagnostics:true, compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},
  });
  assert.deepEqual(output.diagnostics?.filter(item => item.category === ts.DiagnosticCategory.Error),[]);
  const mod = {exports:{}};
  const mocks = {
    'server-only':{}, 'node:fs/promises':{readFile}, 'node:path':path, react:{cache:fn => fn},
    './email':{esc:value => String(value).replace(/[&<>"']/g,ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]))},
  };
  new Function('require','module','exports',output.outputText)(name => {assert.ok(Object.hasOwn(mocks,name)); return mocks[name];},mod,mod.exports);
  return mod.exports.inlineEmailPreviewLogo;
}

test('isolated email preview embeds the exact existing PNG without changing action links or remote email templates', async () => {
  const origin = 'https://example.invalid';
  const html = `<img src="${origin}/brand/email/avalon-mark.png" alt="Avalon Core Agency"><a href="${origin}/admin/signup">Activate</a>`;
  const result = await load()(html,origin);
  const encoded = /src="data:image\/png;base64,([A-Za-z0-9+/=]+)"/.exec(result)?.[1];
  assert.ok(encoded);
  assert.deepEqual(Buffer.from(encoded,'base64'),fs.readFileSync('public/brand/email/avalon-mark.png'));
  assert.ok(result.includes(`href="${origin}/admin/signup"`));
  assert.ok(html.includes(`${origin}/brand/email/avalon-mark.png`),'original outbound HTML is unchanged');
  assert.doesNotMatch(fs.readFileSync('src/lib/comms/email.ts','utf8'),/inlineEmailPreviewLogo|data:image\/png;base64/);
  assert.match(fs.readFileSync('src/components/agents/invitation-panel.tsx','utf8'),/sandbox=""/);
});

test('the preview helper reads only its fixed local asset and does not fetch arbitrary image URLs', async () => {
  let reads = 0;
  const inline = load(async file => {reads++; assert.equal(file,path.join(process.cwd(),'public/brand/email/avalon-mark.png')); throw new Error('missing asset');});
  const other = '<img src="https://unrelated.invalid/mark.png">';
  assert.equal(await inline(other,'https://example.invalid'),other);
  assert.equal(reads,0);
  await assert.rejects(inline('<img src="https://example.invalid/brand/email/avalon-mark.png">','https://example.invalid/'),/missing asset/);
  assert.equal(reads,1);
});
