const { test } = require('node:test');
const assert = require('node:assert/strict');
const load = require('../scripts/creative-bridge/continuity-loader.cjs');
const { readZip } = load('src/lib/project-bridge/zip.ts');
const { writeZip } = load('src/lib/project-bridge/zip-write.ts');

function archive() {
  return Buffer.from(writeZip([{path:'index.html',bytes:Buffer.from('hello')}]));
}
function central(zip) {
  return zip.readUInt32LE(zip.length-22+16);
}
test('Project Bridge rejects conflicting central and local ZIP metadata', () => {
  assert.equal(readZip(archive()).ok,true);
  for (const mutate of [
    z=>{z[30]=0x78;},
    z=>z.writeUInt16LE(0,6),
    z=>z.writeUInt32LE(0,14),
    z=>z.writeUInt32LE(1,18),
    z=>z.writeUInt32LE(1,22),
  ]) {
    const zip=archive(); mutate(zip);
    assert.equal(readZip(zip).reason,'local_header_mismatch');
  }
  const zip=archive();
  zip.writeUInt16LE(0x0840,6);
  assert.equal(readZip(zip).reason,'encrypted_entry');
});
test('Project Bridge supports matching streaming flags and bounds the central directory',()=>{
  const original=archive();
  const offset=central(original);
  const descriptor=Buffer.alloc(16);
  descriptor.writeUInt32LE(0x08074b50,0);
  descriptor.writeUInt32LE(original.readUInt32LE(14),4);
  descriptor.writeUInt32LE(5,8);
  descriptor.writeUInt32LE(5,12);
  const streamed=Buffer.concat([original.subarray(0,offset),descriptor,original.subarray(offset)]);
  streamed.writeUInt32LE(offset+16,streamed.length-6);
  streamed.writeUInt16LE(0x0808,6);
  streamed.writeUInt16LE(0x0808,central(streamed)+8);
  streamed.fill(0,14,26);
  assert.equal(readZip(streamed).ok,true);
  const short=archive();
  short.writeUInt32LE(46,short.length-10);
  assert.equal(readZip(short).reason,'corrupt_central_directory');
});
