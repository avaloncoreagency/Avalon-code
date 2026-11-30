const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');

function load(path, mocks) {
  const js = ts.transpileModule(fs.readFileSync(path, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText;
  const mod = { exports: {} };
  new Function('require', 'module', 'exports', js)(name => {
    if (Object.hasOwn(mocks, name)) return mocks[name];
    if (name === 'react/jsx-runtime') return require(name);
    throw new Error(`Unexpected dependency: ${name}`);
  }, mod, mod.exports);
  return mod.exports;
}

const OWNER = '00000000-0000-4000-8000-0000000000a1';
const senderRow = (status = 'unverified', evidence = '') => ({
  invite_sender_email: 'sender@example.invalid', invite_sender_status: status, invite_sender_evidence: evidence,
});

async function panel(row, options = {}) {
  let previews = 0;
  const { AgentInvitationPanel } = load('src/components/agents/invitation-panel.tsx', {
    '@/components/os/ui': { Badge: ({ tone, children }) => React.createElement('span', { 'data-tone': tone }, children) },
    '@/components/os/os.module.css': {},
    '@/lib/i18n': { pick: (lang, es, en) => lang === 'en' ? en : es },
    '@/lib/comms/company-server': {
      appOrigin: () => 'https://example.invalid',
      loadCompany: async () => ({ ready: options.ready ?? !!row, row, contact: { inviteSender: 'fallback@example.invalid', inviteSenderVerified: true } }),
      signerForUser: async (_db, id) => { assert.equal(id, OWNER); return { name: 'Owner QA', title: 'CEO' }; },
    },
    '@/lib/comms/email': { renderAgentInvite: ({ inviter }) => { previews++; return { subject: `Invitation from ${inviter.name}`, html: '<p>Synthetic illustration</p>' }; } },
    '@/lib/comms/email-preview': { inlineEmailPreviewLogo: async html => { if (options.previewError) throw new Error('asset unavailable'); return html; } },
    './invite-actions': { updateInviteSender: async () => assert.fail('rendering must not save or send') },
  });
  const html = renderToStaticMarkup(await AgentInvitationPanel({ supabase: {}, userId: OWNER, lang: options.lang ?? 'es', status: options.status }));
  return { html, previews };
}

test('sender panel distinguishes pending, failed and owner-recorded evidence without claiming SMTP health', async () => {
  for (const [row, state, label] of [
    [senderRow(), 'pending', 'Verificación pendiente'],
    [senderRow('failed', 'Synthetic provider failure'), 'failed', 'Verificación fallida'],
    [senderRow('verified', 'Synthetic delivery evidence'), 'evidence-recorded', 'Evidencia registrada'],
  ]) {
    const { html } = await panel(row);
    assert.ok(html.includes(`data-agent-invite-identity="${state}"`));
    assert.ok(html.includes(label));
    assert.match(html, /sender@example\.invalid/);
    assert.doesNotMatch(html, /BLOQUEADO|BLOCKED|fallback@example/);
    assert.match(html, /no comprueba ni bloquea el envío/);
    assert.match(html, /Guardar este registro no cambia el remitente ni la configuración SMTP/);
  }
});

test('a verified flag without recorded evidence remains pending', async () => {
  const { html } = await panel(senderRow('verified', ' '));
  assert.match(html, /data-agent-invite-identity="pending"/);
  assert.doesNotMatch(html, /data-agent-invite-identity="evidence-recorded"/);
});

test('unavailable sender data never turns defaults into an apparently configured sender or preview', async () => {
  for (const [row, ready] of [[null, false], [null, true], [senderRow('verified', 'Old synthetic evidence'), false]]) {
    const { html, previews } = await panel(row, { ready });
    assert.match(html, /data-agent-invite-identity="unavailable"/);
    assert.doesNotMatch(html, /sender@example|fallback@example|data-invite-sender-form|<iframe/);
    assert.match(html, /no se ha determinado el estado de SMTP/);
    assert.equal(previews, 0);
  }
});

test('preview explains the template and signature boundary in both languages', async () => {
  const es = await panel(senderRow());
  assert.match(es.html, /Vista ilustrativa de la invitación/);
  assert.match(es.html, /su firma y remitente pueden diferir/);
  assert.match(es.html, /Owner QA/);
  assert.match(es.html, /CEO/);
  const en = await panel(senderRow(), { lang: 'en' });
  assert.match(en.html, /Illustrative invitation preview/);
  assert.match(en.html, /its signature and sender may differ/);
  assert.match(en.html, /No invitation is sent here/);
});

test('preview asset failures leave sender identity available and report the illustration as unavailable', async () => {
  const { html } = await panel(senderRow(), { previewError:true });
  assert.match(html,/sender@example\.invalid/);
  assert.match(html,/No se pudo cargar la vista ilustrativa/);
  assert.doesNotMatch(html,/<iframe/);
});

function action(options = {}) {
  const writes = [], invalidations = [];
  let saved;
  const { updateInviteSender } = load('src/components/agents/invite-actions.ts', {
    'next/cache': { revalidatePath: path => invalidations.push(path) },
    '@/lib/agents/portal': { AGENT_PORTAL_PATH: '/admin/staff' },
    '@/lib/os/actions': {
      field: (form, key) => form.get(key) ?? '',
      back: (path, params) => { throw Object.assign(new Error('redirect'), { path, params }); },
      ownerForAction: async () => {
        if (options.denied) throw new Error('owner_required');
        return { userId: OWNER, supabase: { from: table => {
          assert.equal(table, 'avalon_company_settings');
          return {
            update: values => {
              writes.push(values); saved = { ...values };
              return { eq: async (key, value) => {
                assert.deepEqual([key, value], ['id', 1]);
                if (options.throwWrite) throw new Error('network');
                return { error: options.writeError ? { message: 'synthetic failure' } : null };
              } };
            },
            select: () => ({ eq: () => ({ maybeSingle: async () => {
              if (options.throwRead) throw new Error('network');
              return { data: options.filtered ? null : { ...saved, ...options.readOverride }, error: null };
            } }) }),
          };
        } } };
      },
    },
  });
  const form = new FormData();
  form.set('invite_sender_email', ' SENDER@example.invalid ');
  form.set('invite_sender_status', options.status ?? 'verified');
  form.set('invite_sender_evidence', options.evidence ?? 'Synthetic delivery evidence');
  return { run: () => updateInviteSender(form), writes, invalidations };
}

test('sender records require an owner and evidence; rejected input does not write', async () => {
  const denied = action({ denied: true });
  await assert.rejects(denied.run(), /owner_required/);
  assert.equal(denied.writes.length, 0);
  const missing = action({ evidence: '' });
  await assert.rejects(missing.run(), e => e.params?.invite_sender === 'invalid');
  assert.equal(missing.writes.length, 0);
});

test('a confirmed sender save records the exact sender, owner and evidence without contacting a mail service', async () => {
  const a = action();
  await assert.rejects(a.run(), e => e.path === '/admin/staff#agent-invite-identity' && e.params?.invite_sender === 'saved');
  assert.equal(a.writes.length, 1);
  assert.deepEqual(Object.keys(a.writes[0]).sort(), ['invite_sender_email', 'invite_sender_evidence', 'invite_sender_status', 'updated_at', 'updated_by']);
  assert.equal(a.writes[0].invite_sender_email, 'sender@example.invalid');
  assert.equal(a.writes[0].updated_by, OWNER);
  assert.equal(a.writes[0].invite_sender_evidence, 'Synthetic delivery evidence');
  assert.deepEqual(a.invalidations, ['/admin/staff']);
});

test('write, read and RLS failures report an unconfirmed save separately from invalid input', async () => {
  for (const options of [{ writeError: true }, { throwWrite: true }, { throwRead: true }, { filtered: true },
    { readOverride: { invite_sender_email: 'different@example.invalid' } }, { readOverride: { invite_sender_evidence: 'Different evidence' } }]) {
    const a = action(options);
    await assert.rejects(a.run(), e => e.params?.invite_sender === 'save-failed');
    assert.deepEqual(a.invalidations, []);
  }
  const { html } = await panel(senderRow(), { status: 'save-failed' });
  assert.match(html, /role="alert"/);
  assert.match(html, /No se pudo confirmar el guardado/);
  assert.match(html, /<details[^>]* open=""[^>]*><summary>Cambiar remitente/);
});
