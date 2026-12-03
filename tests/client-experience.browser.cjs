'use strict';
// AVALON-CLAUDE-CAX-OMEGA-001 end to end on SYNTHETIC data: PGlite + REST bridge + production build (`npm run build` first).
// Runs with CLIENT_EXPERIENCE_BROWSER=1. Chromium emulation — NOT physical Safari/iOS.
// Flow: confirmed sale → "Iniciar onboarding" → product/invoice/URL → checklist → PDF manual (private, hash-verified) →
// welcome e-mail prepared and previewed → automatic sending BLOCKED without SMTP → manual send recorded with evidence →
// delivery gate lists blockers → Clients 360 panel → Settings (client SMTP BLOCKED, no agent invites there) → no horizontal scroll at
// 320 / 375 / 390 / 430 / 768 / 1440 px. No e-mail is sent and no external service is called.
// Agent invitations are covered by tests/agent-portal-invitations.test.cjs (rendered panel) — they belong to AGENT PORTAL.
const { test } = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs');
const { spawn } = require('node:child_process'), { createServer } = require('node:http');

const OWNER = '00000000-0000-4000-8000-0000000000f1';
const DIR = process.env.EVIDENCE_DIR || 'evidence/client-experience';
const COMPANY = 'Cafetería Sintética QA';
const SIGNER = 'Owner Sintético QA';

test('Client experience: onboarding → manual → welcome e-mail → Clients 360 → settings, responsive', { timeout: 480000 }, async t => {
  if (process.env.CLIENT_EXPERIENCE_BROWSER !== '1') return t.skip('CLIENT_EXPERIENCE_BROWSER=1 required');
  const { PGlite } = require('@electric-sql/pglite'), { chromium } = require('playwright');
  const { startBridge } = require('./support/rest-bridge.cjs');
  fs.mkdirSync(DIR, { recursive: true });
  const db = new PGlite(); t.after(() => db.close());
  await db.exec(fs.readFileSync('tests/sql/00_supabase_stub.sql', 'utf8'));
  await db.query('insert into auth.users(id,email) values($1,$2)', [OWNER, 'client-experience-qa@example.invalid']);
  for (const f of fs.readdirSync('supabase/migrations').filter(f => f.endsWith('.sql')).sort()) {
    await db.exec(fs.readFileSync('supabase/migrations/' + f, 'utf8'));
    if (f.startsWith('20261102053022')) await db.query("insert into agency_memberships(user_id,role) values($1,'owner')", [OWNER]);
  }
  await db.query('insert into crm_private.finance_access(user_id) values($1)', [OWNER]);
  await db.exec(`set request.jwt.claim.sub='${OWNER}'; set role authenticated;`);
  await db.query("update crm_service_catalog set suggested_price=900 where code='desarrollo-web'");
  await db.query("update crm_service_catalog set offer_status='approved' where code='desarrollo-web'");
  await db.query("insert into office_profiles(user_id,display_name,title) values($1,$2,'Cofundador')", [OWNER, SIGNER]); // own profile only
  const one = async (q, p) => (await db.query(q, p)).rows[0];
  const client = (await one("insert into crm_clients(legal_name,trade_name,source,owner_id) values($1,$1,'Manual',$2) returning id", [COMPANY, OWNER])).id;
  await db.query("insert into crm_contacts(client_id,full_name,email,is_primary) values($1,'Laura QA','laura.qa@example.invalid',true)", [client]);
  const lead = (await one('select public.crm_ensure_client_opportunity($1) id', [client])).id;
  // Signature evidence (OPS-002/003): an agreement version, a contract linked to it BEFORE signature, then the
  // full evidence flow up to owner verification. Synthetic only.
  const agreementId = (await one(`insert into crm_client_agreement_drafts(client_id,template_version,snapshot,snapshot_sha256,created_by)
    values($1,'ACA-MSA-1.1-2026-11','{"schemaVersion":1}'::jsonb,$2,$3) returning id`, [client, 'f'.repeat(64), OWNER])).id;
  const contract = (await one("insert into crm_contracts(lead_id,title,agreement_draft_id,agreement_sha256) values($1,'Acuerdo sintético QA',$2,$3) returning id", [lead, agreementId, 'f'.repeat(64)])).id;
  await db.query("update crm_contracts set status='sent_for_signature' where id=$1", [contract]);
  await db.query("update crm_contracts set status='signed_pending_verification', signed_at=now(), signer_name='Firmante Sintético', external_reference='SYNTHETIC-ENVELOPE-QA' where id=$1", [contract]);
  await db.query("update crm_contracts set status='verified_signed', verification_method='document_review', verification_note='Documento firmado revisado por un owner (sintético QA).' where id=$1", [contract]);
  const sale = (await one('select public.crm_confirm_sale($1::jsonb) r', [JSON.stringify({ idempotency_key: '95000000-0000-4000-8000-000000000001', client_id: client, lead_id: lead, seller_id: OWNER,
    lines: [{ service_code: 'desarrollo-web', unit_price: '900.00' }] })])).r;
  const invoice = (await one('select crm_invoice_record($1::jsonb) r', [JSON.stringify({ sale_id: sale.sale_id, number: 'QA-FAC-0001', amount: '900.00' })])).r.invoice_id;
  await db.exec('reset role');

  const enc = x => Buffer.from(JSON.stringify(x)).toString('base64url'), exp = Math.floor(Date.now() / 1000) + 3600;
  const user = { id: OWNER, email: 'client-experience-qa@example.invalid', aud: 'authenticated', role: 'authenticated', app_metadata: { provider: 'email' }, user_metadata: {}, identities: [], created_at: '2026-01-01T00:00:00Z' };
  const access_token = enc({ alg: 'HS256', typ: 'JWT' }) + '.' + enc({ sub: OWNER, exp, role: 'authenticated', aal: 'aal1' }) + '.' + enc('synthetic');
  const session = { access_token, refresh_token: 'synthetic', token_type: 'bearer', expires_in: 3600, expires_at: exp, user };
  const bridge = await startBridge(db, { users: new Map([[access_token, user]]) }); t.after(() => bridge.close());
  const reservation = createServer(); await new Promise(r => reservation.listen(0, '127.0.0.1', r));
  const port = reservation.address().port; await new Promise(r => reservation.close(r));
  const origin = 'http://localhost:' + port;
  const env = { ...process.env, APP_ORIGIN: origin, NEXT_PUBLIC_SUPABASE_URL: bridge.url, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'synthetic-key', AVALON_RADAR_EXTERNAL_ENABLED: 'false' };
  for (const k of Object.keys(env)) if (k.startsWith('AVALON_SMTP_')) delete env[k]; // no transport: nothing can be sent
  const child = spawn(process.execPath, [require.resolve('next/dist/bin/next'), 'start', '--hostname', '127.0.0.1', '-p', String(port)], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = ''; child.stdout.on('data', b => log += b); child.stderr.on('data', b => log += b);
  t.after(() => require('./support/stop-child.cjs')(child));
  for (let i = 0; i < 150; i++) { try { if ((await fetch(origin + '/login')).status < 500) break; } catch {} if (i === 149) assert.fail(log); await new Promise(r => setTimeout(r, 100)); }

  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, headless: true });
  t.after(() => browser.close());
  const cookie = { name: 'sb-127-auth-token', value: 'base64-' + Buffer.from(JSON.stringify(session)).toString('base64url'), url: origin };
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await ctx.addCookies([cookie, { name: 'avalon-lang', value: 'es', url: origin }]);
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(20000);

  // 1. The confirmed sale is eligible; starting onboarding is idempotent per sale.
  await page.goto(`${origin}/admin/workspace/crm/onboarding`);
  const eligible = page.locator('[data-eligible-sale]');
  await eligible.first().waitFor();
  await eligible.first().getByRole('button', { name: 'Iniciar onboarding' }).click();
  await page.waitForURL(/\/crm\/onboarding\/[0-9a-f-]{36}/);
  const onboardingId = page.url().match(/onboarding\/([0-9a-f-]{36})/)[1];
  assert.equal(await page.locator('[data-onboarding-stage]').getAttribute('data-onboarding-stage'), 'preparation');
  const row = await one('select client_id, sale_id from crm_client_onboardings where id=$1', [onboardingId]);
  assert.deepEqual([row.client_id, row.sale_id], [client, sale.sale_id], 'onboarding hangs off crm_clients.id and the sale');
  const onboardingUrl = page.url();
  await page.goto(`${origin}/admin/workspace/crm/onboarding?stage=build`);
  assert.equal(await eligible.count(), 0, 'a stage filter cannot make an onboarded sale eligible again');
  await page.goto(onboardingUrl);

  // 2. Product, issued invoice and the real https URL.
  const details = page.locator('form').filter({ has: page.locator('input[name="live_url"]') });
  await details.locator('select[name="project_id"]').selectOption({ index: 1 });
  await details.locator('select[name="invoice_id"]').selectOption(invoice);
  await details.locator('input[name="live_url"]').fill('https://cafeteria-qa.example.invalid');
  await details.getByRole('button', { name: 'Guardar' }).click();
  await page.waitForURL(u => u.searchParams.get('ok') === 'saved'); // the reloaded page carries the new optimistic version
  assert.equal((await one('select invoice_id from crm_client_onboardings where id=$1', [onboardingId])).invoice_id, invoice);

  // 3. Checklist item toggled and persisted.
  const firstItem = page.locator('[data-checklist]').first();
  const key = await firstItem.getAttribute('data-checklist');
  await firstItem.getByRole('button', { name: 'Marcar hecho' }).click();
  await page.locator(`[data-checklist="${key}"][data-done="1"]`).waitFor()
    .catch(async e => { throw new Error(`checklist not saved: ${page.url()} ${await page.locator('[role="alert"]').allInnerTexts()}`, { cause: e }); });

  // 4. PDF manual: generated from real data, downloadable only by an owner and only under its onboarding.
  await page.getByRole('button', { name: 'Generar manual PDF' }).click();
  await page.locator('[data-document="issued"]').waitFor();
  const doc = await one("select id, sha256 from crm_client_documents where onboarding_id=$1 and status='issued'", [onboardingId]);
  const pdf = await page.request.get(`${origin}/admin/workspace/crm/onboarding/${onboardingId}/documents/${doc.id}`);
  assert.equal(pdf.status(), 200);
  assert.match(pdf.headers()['content-type'], /application\/pdf/);
  assert.match(pdf.headers()['cache-control'] ?? '', /no-store/);
  const bytes = await pdf.body();
  assert.equal(bytes.subarray(0, 5).toString(), '%PDF-');
  assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'), doc.sha256, 'downloaded bytes match the stored hash');
  assert.match(bytes.toString('latin1'), /https:\/\/cafeteria-qa\.example\.invalid/);
  const foreign = await page.request.get(`${origin}/admin/workspace/crm/onboarding/00000000-0000-4000-8000-00000000dead/documents/${doc.id}`);
  assert.equal(foreign.status(), 404, 'a document is never served under another onboarding');
  const anonymous = await (await browser.newContext()).request.get(`${origin}/admin/workspace/crm/onboarding/${onboardingId}/documents/${doc.id}`, { maxRedirects: 0 });
  assert.notEqual(anonymous.status(), 200, 'no public PDF');

  // 4b. G04 Welcome Package: issued client document from canonical data; it never counts as the manual for delivery.
  await page.getByRole('button', { name: 'Generar paquete de bienvenida' }).click();
  await page.locator('[data-document="issued"]', { hasText: 'Paquete de bienvenida · v1' }).waitFor();
  const wp = await one("select id, sha256, kind, version from crm_client_documents where onboarding_id=$1 and kind='welcome_package' and status='issued'", [onboardingId]);
  assert.equal(wp.version, 1);
  const wpPdf = await page.request.get(`${origin}/admin/workspace/crm/onboarding/${onboardingId}/documents/${wp.id}`);
  assert.equal(wpPdf.status(), 200);
  const wpBytes = await wpPdf.body();
  assert.equal(require('node:crypto').createHash('sha256').update(wpBytes).digest('hex'), wp.sha256, 'welcome package bytes match the stored hash');
  assert.ok(!/PENDIENTE|NO DISTRIBUIR/.test(wpBytes.toString('latin1')), 'no internal review stamp on a client document');
  assert.match(wpPdf.headers()['content-disposition'] ?? '', /Avalon-Welcome-/);

  // 5. Welcome e-mail: prepared with real data and the signed-in owner's signature; automatic sending is BLOCKED.
  await page.locator('[data-transport="blocked"]').waitFor();
  const prep = page.locator('form').filter({ has: page.getByRole('button', { name: 'Preparar mensaje' }) });
  await prep.locator('select[name="kind"]').selectOption('client_welcome');
  await prep.getByRole('button', { name: 'Preparar mensaje' }).click();
  await page.locator('[data-outbox="prepared"]').waitFor();
  const msg = await one('select id, subject, body_html, to_email, attachments, status from crm_email_outbox where onboarding_id=$1', [onboardingId]);
  assert.equal(msg.subject, 'Bienvenido a Avalon Core Agency — Comencemos tu proyecto');
  assert.equal(msg.to_email, 'laura.qa@example.invalid');
  assert.match(msg.body_html, new RegExp(SIGNER));
  assert.match(msg.body_html, /avalonacoreagency@gmail\.com/);
  assert.ok(!/Teléfono/.test(msg.body_html), 'no phone without an approved business number');
  assert.equal(await page.locator('[data-outbox="prepared"]').getByRole('button', { name: 'Aprobar y enviar' }).isDisabled(), true);
  // Refresh / second click does not duplicate the same message.
  await prep.getByRole('button', { name: 'Preparar mensaje' }).click();
  await page.locator('[data-outbox="prepared"]').waitFor();
  assert.equal(Number((await one('select count(*) n from crm_email_outbox where onboarding_id=$1', [onboardingId])).n), 1);
  await page.screenshot({ path: `${DIR}/onboarding-1440.png`, fullPage: true });
  // Manual send from Gmail recorded with evidence (never "sent" without it).
  const manual = page.locator('[data-outbox="prepared"] form').filter({ has: page.getByRole('button', { name: 'Registrar envío manual' }) });
  await manual.locator('input[name="evidence"]').fill('Gmail message-id <qa-synthetic-0001@example.invalid>');
  await manual.getByRole('button', { name: 'Registrar envío manual' }).click();
  await page.locator('[data-outbox="sent"]').waitFor();
  const sent = await one('select status, provider, provider_message_id from crm_email_outbox where id=$1', [msg.id]);
  assert.deepEqual([sent.status, sent.provider], ['sent', 'manual']);
  assert.match(sent.provider_message_id, /qa-synthetic-0001/);

  // 6. Delivery gate: cannot be recorded while blockers remain.
  const gate = await page.locator('#delivery').getAttribute('data-delivery-blockers');
  for (const b of ['checklist_incomplete', 'qa_not_passed']) assert.ok(gate.includes(b), `${b} listed: ${gate}`);
  assert.ok(!gate.includes('contract_not_verified'), 'the verified signature satisfies the contract gate');
  assert.equal(await page.getByRole('button', { name: 'Registrar entrega' }).isDisabled(), true);

  // 7. Clients 360 shows onboarding, manual and communications for the same crm_clients.id.
  await page.goto(`${origin}/admin/workspace/crm/clients/${client}`);
  const panel = page.locator('[data-client-experience="ready"]');
  await panel.waitFor();
  await panel.locator('[data-client-onboarding]').first().waitFor();
  assert.match(await panel.innerText(), /Bienvenido a Avalon Core Agency/);
  await page.screenshot({ path: `${DIR}/client-360-1440.png`, fullPage: true });

  // 8. Settings holds client communications only; agent invitations live in AGENT PORTAL (never in Configuración).
  await page.goto(`${origin}/admin/settings/communications`);
  const status = await page.locator('section[aria-labelledby="status"]').innerText();
  assert.match(status, /BLOQUEADO: SMTP sin configurar/);
  assert.doesNotMatch(await page.locator('#main').innerText(), /Invitación de agente|Remitente de invitaciones|Invitation sender/, 'no agent invitation settings in Configuración');
  assert.equal(await page.locator('[name="invite_sender_email"], [name="invite_sender_evidence"]').count(), 0, 'no invitation sender form in Configuración');
  assert.equal(await page.locator('iframe[data-preview="invite"]').count(), 0);
  assert.equal(await page.locator('[data-agent-portal-link] a').getAttribute('href'), '/admin/staff', 'the Agent Portal ships in this branch');
  assert.match(await page.locator('[data-agent-portal-link]').innerText(), /AGENT PORTAL/);
  assert.equal(await page.locator('input[name="support_phone"]').inputValue(), '', 'phone stays pending');
  assert.equal(await page.locator('input[name="invite_sender_email"]').count(), 0);
  await page.frameLocator('iframe[data-preview="welcome"]').getByText('Hola, Nombre del cliente', { exact: false }).first().waitFor();
  await page.screenshot({ path: `${DIR}/settings-1440.png`, fullPage: true });
  // Saving support details works and is signed by the owner; the invitation sender is untouched.
  await page.locator('input[name="support_hours"]').fill('Lunes a viernes 9:00–17:00 (QA)');
  await page.locator('form[data-company-settings]').getByRole('button', { name: 'Guardar' }).click();
  await page.waitForURL(u => u.searchParams.get('ok') === 'settings', { waitUntil: 'commit' });
  const cfg = await one('select support_hours, updated_by, invite_sender_email, invite_sender_status from avalon_company_settings');
  assert.deepEqual([cfg.support_hours, cfg.updated_by, cfg.invite_sender_email, cfg.invite_sender_status], ['Lunes a viernes 9:00–17:00 (QA)', OWNER, 'avalonacoreagency@gmail.com', 'unverified']);

  // A delivered marketing service has a recipient and delivery evidence, but no hosted URL.
  await db.exec(`set request.jwt.claim.sub='${OWNER}'; set role authenticated;`);
  let marketing;
  try {
    marketing = (await one("insert into crm_client_onboardings(client_id,product_type,title,commercial_owner_id) values($1,'marketing','Campaña QA',$2) returning id", [client, OWNER])).id;
    await db.query("update crm_client_onboardings set stage='delivered',qa_passed=true,delivery_approved_by=$2,delivered_at=now(),delivered_to='Laura QA' where id=$1", [marketing, OWNER]);
  } finally {
    await db.exec('reset role');
  }
  await page.goto(`${origin}/admin/workspace/crm/onboarding/${marketing}`);
  for (const language of ['es', 'en']) {
    await prep.locator('select[name="kind"]').selectOption('delivery_notice');
    await prep.locator('select[name="lang"]').selectOption(language);
    await prep.getByRole('button', { name: 'Preparar mensaje' }).click();
    await page.waitForURL(u => u.searchParams.get('ok') === 'email_prepared');
    await page.reload();
    const draft = await one("select to_email,body_text,status from crm_email_outbox where onboarding_id=$1 and kind='delivery_notice' and lang=$2", [marketing, language]);
    assert.equal(draft.to_email, 'laura.qa@example.invalid');
    assert.equal(draft.status, 'prepared');
    assert.match(draft.body_text, /Campaña QA/);
    assert.doesNotMatch(draft.body_text, /Dirección de acceso|Access URL|null/);
    await page.goto(`${origin}/admin/workspace/crm/onboarding/${marketing}`);
  }

  // 9. Responsive: no horizontal page scroll.
  // 8b. Owner document library: department packs visible to owners, every document pending (never distributed).
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${origin}/admin/workspace/crm/documents?doc=WP-001`);
  assert.equal(await page.locator('[data-library-doc]').count(), 22);
  assert.equal(await page.locator('[data-library-doc][data-approval="approved"]').count(), 0);
  await page.locator('[data-library-selected="WP-001"] pre').waitFor();
  assert.match(await page.locator('[data-library-selected="WP-001"]').innerText(), /Welcome Package/);
  // G03: filters narrow the list; the owners' review pack is offered from the library.
  await page.goto(`${origin}/admin/workspace/crm/documents?audience=client&service=crm&approval=pending`);
  const shown = await page.locator('[data-library-doc]').evaluateAll(els => els.map(e => e.getAttribute('data-library-doc')));
  assert.ok(shown.length > 0 && shown.every(id => !id.startsWith('AG-')), 'client filter hides staff documents');
  assert.ok(shown.includes('OB-CRM-001') && !shown.includes('OB-WEB-001'), 'service filter keeps CRM and shared documents only');
  assert.equal(await page.locator('[data-review-pack]').getAttribute('href'), '/admin/workspace/crm/documents/review-pack');
  const pages = [`/admin/workspace/crm/documents?doc=OB-WEB-001`, `/admin/workspace/crm/documents?audience=client&q=manual`, `/admin/workspace/crm/onboarding`,
    `/admin/workspace/crm/onboarding/${onboardingId}`, `/admin/workspace/crm/clients/${client}`, `/admin/settings/communications`, `/admin/workspace/crm/communications`];
  for (const width of [320, 375, 390, 430, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const p of pages) {
      await page.goto(origin + p);
      await page.waitForLoadState('load'); await page.locator('h1').first().waitFor();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assert.ok(overflow <= 1, `${p} overflows by ${overflow}px at ${width}px`);
    }
    if (width === 390) await page.screenshot({ path: `${DIR}/onboarding-390.png`, fullPage: true });
  }
  await db.query(`insert into crm_client_onboardings(client_id, title, product_type, created_by, updated_at)
    select $1, 'Onboarding sintético ' || n, 'website', $2, now() + interval '1 minute' from generate_series(1, 101) n`, [client, OWNER]);
  await page.goto(`${origin}/admin/workspace/crm/onboarding`);
  assert.equal(await page.locator('[data-onboarding]').count(), 100, 'fixture fills the visible list');
  assert.equal(await page.locator(`a[href$="/onboarding/${onboardingId}"]`).count(), 0, 'the original onboarding is outside the 100 visible rows');
  assert.equal(await eligible.count(), 0, 'an onboarding outside the visible list still makes its sale ineligible');
  assert.deepEqual(errors, [], 'no client-side errors');
});

// Reconstruct the historical schema without onboarding to exercise graceful degradation.
test('Client experience pages degrade honestly before migration 20261124140000', { timeout: 300000 }, async t => {
  if (process.env.CLIENT_EXPERIENCE_BROWSER !== '1') return t.skip('CLIENT_EXPERIENCE_BROWSER=1 required');
  const { PGlite } = require('@electric-sql/pglite'), { startBridge } = require('./support/rest-bridge.cjs');
  const db = new PGlite(); t.after(() => db.close());
  await db.exec(fs.readFileSync('tests/sql/00_supabase_stub.sql', 'utf8'));
  await db.query('insert into auth.users(id,email) values($1,$2)', [OWNER, 'client-experience-qa@example.invalid']);
  for (const f of fs.readdirSync('supabase/migrations').filter(f => f.endsWith('.sql') && !f.startsWith('20261124140000') && !f.startsWith('20261124190000') && !f.startsWith('20261124200000') && !f.startsWith('20261125100000')
    && !f.startsWith('20261125120000') && !f.startsWith('20261125120100') && !f.startsWith('20261125140000')
     // Convergence depends on the deliberately absent outbox; its termination guard
     // also depends on convergence's contract columns, absent in this historical schema.
     && !f.startsWith('20261126100000') && !f.startsWith('20261130170530')).sort()) {
    await db.exec(fs.readFileSync('supabase/migrations/' + f, 'utf8'));
    if (f.startsWith('20261102053022')) await db.query("insert into agency_memberships(user_id,role) values($1,'owner')", [OWNER]);
  }
  await db.exec(`set request.jwt.claim.sub='${OWNER}'; set role authenticated;`);
  const client = (await db.query("insert into crm_clients(legal_name,trade_name,source,owner_id) values('Cliente Pre QA','Cliente Pre QA','Manual',$1) returning id", [OWNER])).rows[0].id;
  await db.exec('reset role');
  const enc = x => Buffer.from(JSON.stringify(x)).toString('base64url'), exp = Math.floor(Date.now() / 1000) + 3600;
  const user = { id: OWNER, email: 'client-experience-qa@example.invalid', aud: 'authenticated', role: 'authenticated', app_metadata: { provider: 'email' }, user_metadata: {}, identities: [], created_at: '2026-01-01T00:00:00Z' };
  const access_token = enc({ alg: 'HS256', typ: 'JWT' }) + '.' + enc({ sub: OWNER, exp, role: 'authenticated', aal: 'aal1' }) + '.' + enc('synthetic');
  const session = { access_token, refresh_token: 'synthetic', token_type: 'bearer', expires_in: 3600, expires_at: exp, user };
  const bridge = await startBridge(db, { users: new Map([[access_token, user]]) }); t.after(() => bridge.close());
  const reservation = createServer(); await new Promise(r => reservation.listen(0, '127.0.0.1', r));
  const port = reservation.address().port; await new Promise(r => reservation.close(r));
  const origin = 'http://localhost:' + port;
  const child = spawn(process.execPath, [require.resolve('next/dist/bin/next'), 'start', '--hostname', '127.0.0.1', '-p', String(port)], {
    env: { ...process.env, APP_ORIGIN: origin, NEXT_PUBLIC_SUPABASE_URL: bridge.url, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'synthetic-key', AVALON_RADAR_EXTERNAL_ENABLED: 'false' }, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = ''; child.stdout.on('data', b => log += b); child.stderr.on('data', b => log += b);
  t.after(() => require('./support/stop-child.cjs')(child));
  for (let i = 0; i < 150; i++) { try { if ((await fetch(origin + '/login')).status < 500) break; } catch {} if (i === 149) assert.fail(log); await new Promise(r => setTimeout(r, 100)); }
  const cookie = 'sb-127-auth-token=base64-' + Buffer.from(JSON.stringify(session)).toString('base64url') + '; avalon-lang=es';
  for (const [path, text] of [['/admin/workspace/crm/onboarding', /no encuentra la estructura de datos requerida/], [`/admin/workspace/crm/onboarding/00000000-0000-4000-8000-000000000001`, /no encuentra la estructura de datos requerida/],
    [`/admin/workspace/crm/clients/${client}`, /Requiere la migración 20261124140000/], ['/admin/settings/communications', /Migración 20261124140000 pendiente/]]) {
    const r = await fetch(origin + path, { headers: { cookie }, redirect: 'manual' });
    const body = await r.text();
    assert.equal(r.status, 200, `${path} → ${r.status}`);
    assert.match(body, text, path);
  }
});
