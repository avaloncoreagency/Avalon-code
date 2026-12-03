// Recoverable quote-save failures must keep the mounted wizard and its idempotency/version guards.
// Exercises the real server actions with an isolated session/RPC boundary; no hosted data or mail.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const load = require('../scripts/creative-bridge/continuity-loader.cjs');
const model = load('src/lib/quotes/model.ts');
const text = load('src/lib/quotes/text.ts');
const seller = load('src/lib/staff/seller.ts');

const LEAD = '00000000-0000-4000-8000-000000000001';
const KEY = '00000000-0000-4000-8000-000000000002';
const QUOTE = '00000000-0000-4000-8000-000000000003';
const content = () => ({
  schemaVersion: 1, lang: 'es', currency: 'USD', title: 'Propuesta de prueba',
  issueDate: '2026-11-30', validUntil: '2026-12-30',
  client: { company: 'Empresa sintética', contact: '', email: '', phone: '', address: '' },
  issuer: { name: 'Avalon Core Agency', email: '', phone: '' }, seller: 'Equipo de prueba',
  objectives: '', problem: '', solution: 'Un website con reservas.', scope: '', deliverables: '', exclusions: '',
  dependencies: '', timeline: '', support: '', terms: '', notes: '', thirdPartyCosts: '',
  model: 'fixed', lines: [{ code: 'desarrollo-web', name: 'Website', description: '', kind: 'one_time', qty: 1, unitPrice: '500' }], commission: null,
});
const form = () => {
  const data = new FormData();
  for (const [key, value] of Object.entries({
    lead_id: LEAD, request_key: KEY, quote_id: QUOTE, expected_version: '4', from: 'client', note: 'Ajuste de alcance',
    content: JSON.stringify(content()), internal: JSON.stringify({ directCosts: 'Synthetic internal note', marginNote: '', confidential: '' }),
  })) data.set(key, value);
  return data;
};

function actions(role, responses = [], authorized = true) {
  const calls = [], redirects = [], refreshed = [];
  let checks = 0;
  const session = async () => {
    checks++;
    if (!authorized) throw Object.assign(new Error('AUTH_REDIRECT'), { auth: true });
    return { supabase: { rpc: async (name, params) => {
      calls.push({ name, params });
      return responses.shift() ?? { data: null, error: null };
    } } };
  };
  const redirect = url => { redirects.push(url); throw Object.assign(new Error('REDIRECT'), { url }); };
  const string = (data, name) => typeof data.get(name) === 'string' ? data.get(name) : '';
  const deps = {
    'node:crypto': require('node:crypto'),
    'next/navigation': { redirect },
    'next/cache': { revalidatePath: path => refreshed.push(path) },
    '@/lib/quotes/model': model,
    '@/lib/quotes/text': text,
    '@/lib/auth/staff': { requireSeller: session },
    '@/lib/staff/seller': seller,
    '@/lib/staff/work': { DEFAULT_TZ: 'America/New_York', localToUtc: () => { throw new Error('Unexpected calendar call'); } },
    '@/lib/os/actions': {
      ownerForAction: session, field: string,
      uuidField: (data, name) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(string(data, name)) ? string(data, name) : null,
      back: (path, params = {}) => redirect(`${path}?${new URLSearchParams(params)}`),
    },
  };
  const file = role === 'owner' ? 'src/app/admin/workspace/crm/quotes/actions.ts' : 'src/app/staff/seller-actions.ts';
  const js = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const mod = { exports: {} };
  new Function('require', 'module', 'exports', js)(name => {
    assert.ok(Object.hasOwn(deps, name), `Unexpected dependency ${name}`);
    return deps[name];
  }, mod, mod.exports);
  return {
    create: mod.exports[role === 'owner' ? 'createQuote' : 'createSellerQuote'],
    revise: mod.exports[role === 'owner' ? 'reviseQuote' : 'reviseSellerQuote'],
    calls, redirects, refreshed, checks: () => checks,
  };
}

for (const role of ['owner', 'seller']) {
  test(`${role}: invalid quote data returns a field error without discarding the editor`, async () => {
    const a = actions(role), data = form();
    data.set('content', JSON.stringify({ ...content(), solution: '' }));
    assert.deepEqual(await a.create(data), { error: 'fields' });
    assert.deepEqual(await a.revise(data), { error: 'fields' });
    assert.equal(a.checks(), 2);
    assert.deepEqual(a.calls, []);
    assert.deepEqual(a.redirects, []);
    assert.equal(data.get('note'), 'Ajuste de alcance');
  });

  test(`${role}: failed save can retry the same content and request key exactly once`, async () => {
    const a = actions(role, [
      { data: null, error: { message: 'Private database diagnostic should never reach the screen' } },
      { data: { quote_id: QUOTE, existing: true }, error: null },
    ]);
    const data = form(), before = [...data.entries()];
    assert.deepEqual(await a.create(data), { error: role === 'owner' ? 'save' : 'failed' });
    assert.deepEqual(a.redirects, []);
    assert.deepEqual(a.refreshed, []);
    assert.deepEqual([...data.entries()], before, 'draft and its idempotency key are not replaced');
    await assert.rejects(a.create(data), e => e.url?.includes(`/quotes/${QUOTE}?`));
    assert.equal(a.calls.length, 2);
    assert.deepEqual(a.calls[0], a.calls[1], 'retry reuses the same authoritative RPC payload');
    assert.equal(a.calls[0].params.p_request_key, KEY);
    assert.equal(a.calls[0].params.p_content.lines[0].unitPrice, '500.00');
    assert.equal(JSON.stringify(a.calls[0].params.p_content).includes('Synthetic internal note'), false);
    assert.equal(a.calls[0].params.p_internal.directCosts, 'Synthetic internal note');
  });

  test(`${role}: stale revision returns a conflict and never advances the expected version`, async () => {
    const a = actions(role, [{ data: null, error: { message: 'quote_version_conflict' } }]);
    const data = form();
    assert.deepEqual(await a.revise(data), { error: 'quote_version_conflict' });
    assert.equal(a.calls[0].name, 'crm_quote_revise');
    assert.equal(a.calls[0].params.p_expected_version, 4);
    assert.equal(data.get('expected_version'), '4');
    assert.deepEqual(a.redirects, []);
  });

  test(`${role}: authentication still runs before validation or any quote RPC`, async () => {
    const a = actions(role, [], false);
    await assert.rejects(a.create(new FormData()), e => e.auth === true);
    await assert.rejects(a.revise(new FormData()), e => e.auth === true);
    assert.equal(a.checks(), 2);
    assert.deepEqual(a.calls, []);
  });
}
