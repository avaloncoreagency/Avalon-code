'use strict';
const fs = require('node:fs');
const { createHash } = require('node:crypto');
const load = require('../creative-bridge/continuity-loader.cjs');
const { readZip } = load('src/lib/project-bridge/zip.ts');
const { BRIDGE_LIMITS } = load('src/lib/project-bridge/policy.ts');
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const LIMITS = { ...BRIDGE_LIMITS, archiveBytes: 105 * 1024 * 1024, entries: BRIDGE_LIMITS.entries + 1,
  totalUncompressedBytes: BRIDGE_LIMITS.totalUncompressedBytes + 1024 * 1024 };
const hex = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);

function verifyArchive(bytes, expectedZipHash) {
  const archive = hash(bytes);
  if (expectedZipHash && archive !== expectedZipHash) throw Error('archive_digest_mismatch');
  const zip = readZip(bytes,LIMITS);
  if (!zip.ok) throw Error(zip.reason);
  const files = new Map(zip.entries.map(file => [file.path,file.bytes]));
  const data = files.get('AVALON_EXPORT.json');
  if (!data || data.length > 1024 * 1024) throw Error('missing_or_large_manifest');
  files.delete('AVALON_EXPORT.json');
  const manifest = JSON.parse(Buffer.from(data).toString('utf8'));
  if (manifest.format !== 'avalon-library-export/1' || !hex(manifest.version?.content_digest) ||
      !Array.isArray(manifest.files) || !files.size || manifest.files.length !== files.size) throw Error('invalid_manifest');
  for (const file of manifest.files) {
    const content = files.get(file.path);
    if (!content || content.length !== file.size || hash(content) !== file.sha256) throw Error('file_integrity_mismatch');
    files.delete(file.path);
  }
  if (files.size) throw Error('invalid_manifest');
  return { archive_sha256:archive, version_id:manifest.version.id, project_id:manifest.project?.id,
    version_number:manifest.version.number, manifest_digest:manifest.version.content_digest, files:manifest.files.length };
}

function readArchive(path) {
  const fd = fs.openSync(path,fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW ?? 0));
  try {
    const stat = fs.fstatSync(fd);
    if (!stat.isFile()) throw Error('not_regular_file');
    if (stat.size > LIMITS.archiveBytes) throw Error('archive_too_large');
    const bytes = Buffer.alloc(stat.size + 1);
    let offset = 0;
    while (offset < bytes.length) {
      const length = fs.readSync(fd,bytes,offset,bytes.length-offset,offset);
      if (!length) break;
      offset += length;
    }
    if (offset !== stat.size) throw Error('archive_size_changed');
    return bytes.subarray(0,offset);
  } finally {
    fs.closeSync(fd);
  }
}

if (require.main === module) {
  const [, , path, expected] = process.argv;
  try {
    if (!path || (expected && !hex(expected))) throw Error('usage: node scripts/project-bridge/verify-export.cjs <ZIP> [expected SHA-256]');
    process.stdout.write(JSON.stringify(verifyArchive(readArchive(path),expected),null,2)+'\n');
  } catch (error) { process.stderr.write('Verification failed: '+(error.code ?? error.message)+'\n'); process.exitCode=1; }
}
module.exports = { verifyArchive };
