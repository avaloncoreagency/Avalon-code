const { test } = require('node:test');
const assert = require('node:assert/strict');
const { verifyProductRepository } = require('../scripts/creative-bridge/continuity-loader.cjs')('src/lib/dev-bridge/product-repository.ts');

const slug = 'avaloncoreagency/synthetic-product';
const commit = 'a'.repeat(40);
const tip = 'b'.repeat(40);
const env = {
  AVALON_PRODUCT_GITHUB_READ_TOKEN: 'synthetic-only',
  AVALON_GITHUB_MIGUEL_LOGIN: 'fixture-miguel',
  AVALON_GITHUB_SAMUEL_LOGIN: 'fixture-samuel',
};
const repo = {
  id: 31415, full_name: slug, private: true, visibility: 'private', default_branch: 'main',
  owner: { login: 'AvalonCoreAgency', type: 'Organization' },
};
const reference = { slug, branch: 'work/fix', commit };
function provider(meta = repo, overrides = {}) {
  const paths = [];
  const transport = async (url, options) => {
    const actual = new URL(url);
    assert.equal(actual.origin, 'https://api.github.com');
    assert.equal(options.redirect, 'error');
    assert.equal(options.cache, 'no-store');
    const path = actual.pathname.replace('/repos/' + slug, '');
    paths.push(path);
    const body = Object.hasOwn(overrides, path) ? overrides[path] : ({
      '': meta,
      '/branches/work%2Ffix': { name: 'work/fix', commit: { sha: tip } },
      ['/compare/' + commit + '...' + tip]: { status: 'ahead', base_commit: { sha: commit }, merge_base_commit: { sha: commit } },
      '/collaborators/fixture-miguel/permission': { permission: 'admin', user: { login: 'fixture-miguel', type: 'User' } },
      '/collaborators/fixture-samuel/permission': { permission: 'write', user: { login: 'fixture-samuel', type: 'User' } },
    })[path];
    return body === null || body === undefined ? new Response('', { status: 404 }) : Response.json(body);
  };
  return { paths, transport };
}

test('checks actual private organization repository, branch ancestry, and both independent identities', async () => {
  const { transport } = provider();
  const evidence = await verifyProductRepository(reference, env, transport);
  assert.equal(evidence.state, 'verified');
  assert.equal(evidence.repository.id, repo.id);
  assert.equal(evidence.commitOnBranch, true);
  assert.deepEqual(evidence.access, { miguel: 'ready', samuel: 'ready' });
});

test('public and foreign repositories never trigger permissions or commit verification', async () => {
  for (const [meta, expected] of [
    [{ ...repo, private: false, visibility: 'public' }, 'public'],
    [{ ...repo, owner: { login: 'personal', type: 'User' } }, 'foreign'],
  ]) {
    const { paths, transport } = provider(meta);
    assert.equal((await verifyProductRepository(reference, env, transport)).state, expected);
    assert.deepEqual(paths, ['']);
  }
});

test('aliased accounts, branch replacement and provider failures cannot verify access or ancestry', async () => {
  const { paths, transport } = provider(repo, { '/branches/work%2Ffix': null });
  const duplicate = await verifyProductRepository(reference, { ...env, AVALON_GITHUB_SAMUEL_LOGIN: 'Fixture-Miguel' }, transport);
  assert.deepEqual(duplicate.access, { miguel: 'unknown', samuel: 'unknown' });
  assert.equal(duplicate.commitOnBranch, null);
  assert.equal(paths.length, 2);
  assert.equal((await verifyProductRepository(reference, {}, transport)).state, 'unavailable');
  assert.equal((await verifyProductRepository(reference, env, async () => { throw new Error('network'); })).state, 'unavailable');

  const wrong = provider(repo, {
    ['/compare/' + commit + '...' + tip]: { status: 'diverged', base_commit: { sha: commit } },
    '/collaborators/fixture-samuel/permission': { permission: 'read', user: { login: 'fixture-samuel', type: 'User' } },
  });
  const evidence = await verifyProductRepository(reference, env, wrong.transport);
  assert.equal(evidence.commitOnBranch, false);
  assert.equal(evidence.access.samuel, 'read_only');
});
