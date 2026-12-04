const { test } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { mkdtempSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const load = require('../scripts/creative-bridge/continuity-loader.cjs');
const { compareProductArchive, matchGitHubArchive } = load('src/lib/dev-bridge/product-artifact.ts');
const { contentDigest, fileDigest } = load('src/lib/project-bridge/export-manifest.ts');
const { writeZip } = load('src/lib/project-bridge/zip-write.ts');

const entry = Buffer.from('<html><h1>Synthetic v1</h1></html>');
const changed = Buffer.from('<html><h1>Synthetic v2</h1></html>');
const digest = bytes => contentDigest([{ path: 'index.html', sha256: fileDigest(bytes) }]);

test('two local Git author identities continue one independent repo, with exact ZIP matches pinned to each commit', t => {
  const scratch = mkdtempSync(join(tmpdir(), 'avalon-product-git-'));
  t.after(() => rmSync(scratch, { recursive: true, force: true }));
  const git = (cwd, ...args) => execFileSync('git', args, { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
  git(scratch, 'init', '--bare', '--initial-branch=main', 'origin');
  git(scratch, 'clone', 'origin', 'owner-a');
  const a = join(scratch, 'owner-a');
  const b = join(scratch, 'owner-b');
  writeFileSync(join(a, 'index.html'), entry);
  git(a, 'add', 'index.html');
  git(a, '-c', 'user.name=Owner A', '-c', 'user.email=a@example.invalid', 'commit', '-m', 'Initial source');
  git(a, 'push', 'origin', 'main');
  const v1 = git(a, 'rev-parse', 'HEAD').toString().trim();
  git(scratch, 'clone', 'origin', 'owner-b');
  writeFileSync(join(b, 'index.html'), changed);
  git(b, 'switch', '-c', 'owner-b/update');
  git(b, 'add', 'index.html');
  git(b, '-c', 'user.name=Owner B', '-c', 'user.email=b@example.invalid', 'commit', '-m', 'Update source');
  git(b, 'push', 'origin', 'owner-b/update');
  git(a, 'fetch', 'origin');
  const v2 = git(a, 'rev-parse', 'origin/owner-b/update').toString().trim();
  const archive = sha => git(a, 'archive', '--format=zip', '--prefix=fixture/', sha);
  assert.ok(compareProductArchive(archive(v1), '', digest(entry)));
  assert.ok(compareProductArchive(archive(v2), '', digest(changed)));
  assert.equal(compareProductArchive(archive(v2), '', digest(entry)), false);
  assert.equal(git(a, 'rev-parse', 'origin/main').toString().trim(), v1);
});

test('uses only a signed GitHub archive redirect, strips no product files, and rejects mismatches', async () => {
  const bytes = writeZip([
    { path: 'wrapper/products/site/index.html', bytes: entry },
    { path: 'wrapper/README.md', bytes: Buffer.from('Outside the source scope') },
  ]);
  const calls = [];
  const commit = '9'.repeat(40);
  const mock = async (url, init) => {
    calls.push([url, init]);
    return calls.length === 1
      ? new Response(null, { status: 302, headers: { location: 'https://codeload.github.com/signed-fixture' } })
      : new Response(bytes);
  };
  assert.equal(await matchGitHubArchive('avalon-products-qa/fixture', commit, 'products/site', digest(entry), 'fixture-secret', mock), 'matched');
  assert.ok(calls[0][0].endsWith('/zipball/' + commit));
  assert.equal(calls[1][1].headers, undefined);
  assert.equal(compareProductArchive(bytes, '', digest(entry)), false);
  assert.equal(compareProductArchive(bytes, 'products/site', digest(changed)), false);
  let callsToBadProvider = 0;
  assert.equal(await matchGitHubArchive('avalon-products-qa/fixture', commit, '', digest(entry), 'fixture', async () => {
    callsToBadProvider++;
    return new Response(null, { status: 302, headers: { location: 'https://example.invalid/private' } });
  }), 'unavailable');
  assert.equal(callsToBadProvider, 1);
});

test('the publication decision requires every evidence item and refuses a changed reference', async () => {
  const ts = require('typescript');
  const fs = require('node:fs');
  const zip = writeZip([{ path: 'wrapper/index.html', bytes: entry }]);
  const expected = digest(entry);
  const file = { path: 'index.html', sha256: fileDigest(entry), size: entry.length };
  const ref = { repository_id: 'repo-id', branch: 'main', commit_sha: 'a'.repeat(40), source_path: '', updated_at: '2026-12-04' };
  const verification = { state: 'verified', repository: { slug: 'avalon-products-qa/fixture' }, commitOnBranch: true, access: { miguel: 'ready', samuel: 'ready' } };
  const cases = [
    ['ready', {}, {}],
    ['client', { os_projects: { client_id: null } }, {}],
    ['source', { os_source_reviews: null }, {}],
    ['recovery', { os_source_recoveries: null }, {}],
    ['repository', {}, { state: 'public' }],
    ['access', {}, { access: { miguel: 'ready', samuel: 'read_only' } }],
    ['mismatch', { os_project_versions: { file_count: 1, content_digest: digest(changed), entry_path: 'index.html', deployable: 'static' } }, {}],
    ['preview', {}, {}, 'wrong blob'],
    ['reference_changed', {}, {}, null, true],
  ];
  const before = process.env.AVALON_PRODUCT_GITHUB_READ_TOKEN;
  process.env.AVALON_PRODUCT_GITHUB_READ_TOKEN = 'test-only';
  try {
    for (const [outcome, override, provider, wrongBlob, changeRef] of cases) {
      let reads = 0;
      const rows = {
        os_projects: { client_id: 'client-id' }, os_project_versions: { file_count: 1, content_digest: expected, entry_path: 'index.html', deployable: 'static' },
        os_project_source_refs: ref, os_source_reviews: { version_id: 'version' }, os_source_recoveries: { id: 'recovery' },
        os_dev_catalog: { repository_slug: 'avalon-products-qa/fixture', state: 'approved' },
        ...override,
      };
      const db = { from(table) {
        const query = {
          select: () => query, eq: () => query, limit: () => query,
          maybeSingle: async () => ({ data: table === 'os_project_source_refs' && ++reads === 2 && changeRef
            ? { ...ref, commit_sha: 'b'.repeat(40) } : rows[table], error: null }),
        };
        return query;
      } };
      const mocks = {
        'server-only': {},
        './product-repository': { verifyProductRepository: async () => ({ ...verification, ...provider }) },
        './product-artifact': { matchGitHubArchive: async (_slug, _sha, root, hash) => compareProductArchive(zip, root, hash) ? 'matched' : 'mismatch' },
        '../project-bridge/export-manifest': load('src/lib/project-bridge/export-manifest.ts'),
        '../project-bridge/manifest': { loadVersionManifest: async () => [file] },
        '../project-bridge/preview': load('src/lib/project-bridge/preview.ts'),
        '../project-bridge/supabase': { supabaseStore: () => ({ get: async () => wrongBlob ? Buffer.from(wrongBlob) : entry }) },
      };
      const mod = { exports: {} };
      const code = ts.transpileModule(fs.readFileSync('src/lib/dev-bridge/product-publication.ts', 'utf8'), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
      }).outputText;
      new Function('require', 'module', 'exports', code)(id => {
        assert.ok(Object.hasOwn(mocks, id), id);
        return mocks[id];
      }, mod, mod.exports);
      assert.equal(await mod.exports.checkProductPublication(db, 'project', 'version'), outcome);
    }
  } finally {
    if (before === undefined) delete process.env.AVALON_PRODUCT_GITHUB_READ_TOKEN;
    else process.env.AVALON_PRODUCT_GITHUB_READ_TOKEN = before;
  }
});
