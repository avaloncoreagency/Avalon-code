const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const load = require('../scripts/creative-bridge/continuity-loader.cjs');
const { writeZip } = load('src/lib/project-bridge/zip-write.ts');
const { verifyArchive } = require('../scripts/project-bridge/verify-export.cjs');
const hash = bytes => createHash('sha256').update(bytes).digest('hex');

test('private export verification binds all restored bytes to the manifest and optional original ZIP hash', () => {
  const asset = Buffer.from('synthetic project');
  const manifest = {format:'avalon-library-export/1',project:{id:'project'},version:{id:'v1',number:1,content_digest:'e'.repeat(64)},
    files:[{path:'index.html',size:asset.length,sha256:hash(asset)}]};
  const pack = (file=asset,m=manifest) => writeZip([{path:'index.html',bytes:file},{path:'AVALON_EXPORT.json',bytes:Buffer.from(JSON.stringify(m))}]);
  const zip = pack();
  assert.equal(verifyArchive(zip,hash(zip)).version_id,'v1');
  assert.throws(() => verifyArchive(zip,'f'.repeat(64)), /archive_digest_mismatch/);
  assert.throws(() => verifyArchive(pack(Buffer.from('modified'))), /file_integrity_mismatch/);
  assert.throws(() => verifyArchive(pack(asset,{...manifest,files:[]})), /invalid_manifest/);
});
