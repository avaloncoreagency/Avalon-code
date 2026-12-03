const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const load = require('../scripts/creative-bridge/continuity-loader.cjs');
const { writeZip } = load('src/lib/project-bridge/zip-write.ts');
const { verifyArchive } = require('../scripts/project-bridge/verify-export.cjs');
const { inspectUpload } = load('src/lib/project-bridge/inspect.ts');
const hash = bytes => createHash('sha256').update(bytes).digest('hex');

test('private export verification binds all restored bytes to the manifest and optional original ZIP hash', () => {
  const asset = Buffer.from('synthetic project');
  const manifest = {format:'avalon-library-export/1',project:{id:'project'},version:{id:'v1',number:1,content_digest:hash('index.html\0'+hash(asset))},
    files:[{path:'index.html',size:asset.length,sha256:hash(asset)}]};
  const pack = (file=asset,m=manifest) => writeZip([{path:'index.html',bytes:file},{path:'AVALON_EXPORT.json',bytes:Buffer.from(JSON.stringify(m))}]);
  const zip = pack();
  assert.equal(verifyArchive(zip,hash(zip)).version_id,'v1');
  assert.throws(() => verifyArchive(zip,'f'.repeat(64)), /archive_digest_mismatch/);
  assert.throws(() => verifyArchive(pack(Buffer.from('modified'))), /file_integrity_mismatch/);
  assert.throws(() => verifyArchive(pack(asset,{...manifest,files:[]})), /invalid_manifest/);
});

test('CLI reads one regular archive with a bounded descriptor', t => {
  const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
  const { spawnSync } = require('node:child_process');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'avalon-export-'));
  t.after(() => fs.rmSync(dir,{recursive:true,force:true}));
  const raw = Buffer.from('QA');
  const manifest = {format:'avalon-library-export/1',project:{id:'project'},version:{id:'v1',number:1,content_digest:hash('index.html\0'+hash(raw))},
    files:[{path:'index.html',size:raw.length,sha256:hash(raw)}]};
  const zip = writeZip([{path:'index.html',bytes:raw},{path:'AVALON_EXPORT.json',bytes:Buffer.from(JSON.stringify(manifest))}]);
  const file = path.join(dir,'backup.zip');
  fs.writeFileSync(file,zip);
  const run = (entry,digest) => spawnSync(process.execPath,['scripts/project-bridge/verify-export.cjs',entry,digest],{encoding:'utf8'});
  const valid = run(file,hash(zip));
  assert.equal(valid.status,0,valid.stderr);
  assert.equal(JSON.parse(valid.stdout).archive_sha256,hash(zip));
  assert.match(run(dir,hash(zip)).stderr,/not_regular_file/);
  const large = path.join(dir,'large.zip');
  fs.writeFileSync(large,'');
  fs.truncateSync(large,106*1024*1024);
  assert.match(run(large,hash(zip)).stderr,/archive_too_large/);
});

test('verified export reimports the exact canonical source, including one common root and UTF-8 names',()=>{
  const source=[{path:'assets/imagen bonita.txt',bytes:Buffer.from('synthetic asset')},
    {path:'assets/versión.txt',bytes:Buffer.from('v1')}];
  const files=source.map(f=>({path:f.path,size:f.bytes.length,sha256:hash(f.bytes)}));
  const digest=hash(files.map(f=>f.path+'\0'+f.sha256).join('\n'));
  const manifest={format:'avalon-library-export/1',project:{id:'fixture'},version:{id:'v1',number:1,content_digest:digest},files};
  const pack=(m=manifest,entries=source)=>writeZip([...entries,{path:'AVALON_EXPORT.json',bytes:Buffer.from(JSON.stringify(m))}]);
  const zip=pack();
  assert.equal(verifyArchive(zip,hash(zip)).manifest_digest,digest);
  const restored=inspectUpload('backup.zip',zip);
  assert.equal(restored.ok,true,JSON.stringify(restored));
  assert.equal(restored.inspection.contentDigest,digest);
  assert.deepEqual(restored.inspection.files.map(f=>f.path),source.map(f=>f.path));
  assert.equal(restored.inspection.skipped.length,0);
  const forged={...manifest,version:{...manifest.version,content_digest:'f'.repeat(64)}};
  assert.throws(()=>verifyArchive(pack(forged)),/manifest_digest_mismatch/);
  assert.equal(inspectUpload('bad.zip',pack(forged)).reason,'manifest_digest_mismatch');
  assert.equal(inspectUpload('bad.zip',pack(manifest,[...source,{path:'extra.txt',bytes:Buffer.from('x')}])).reason,'invalid_manifest');
  assert.equal(inspectUpload('bad.zip',pack({...manifest,files:[files[0],files[0]]})).reason,'file_integrity_mismatch');
  assert.throws(()=>writeZip([{path:'../secret.txt',bytes:Buffer.from('x')}]),/unsafe_zip_path/);
});
test('non-object package metadata is handled as a warning, not an import exception',()=>{
  const zip=writeZip([{path:'package.json',bytes:Buffer.from('null')},{path:'index.html',bytes:Buffer.from('<h1>Fixture</h1>')}]);
  const result=inspectUpload('fixture.zip',zip);
  assert.equal(result.ok,true);
  assert.ok(result.inspection.warnings.includes('package_json_invalid'));
  assert.equal(result.inspection.deployable,'needs_build');
});
