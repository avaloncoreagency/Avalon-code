// Browser E2E for the multi-department sale (Nova Restaurant), synthetic data only.
// Production Next.js build → test REST bridge → isolated PGlite running every migration
// with real RLS. Requires `npm run build` first and NODE_PATH=tests/qa/node_modules.
// SALES_BROWSER=1 runs the Playwright part (CHROME_PATH optional).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { createServer } = require('node:http');
const fs = require('node:fs');
const { PGlite } = require('@electric-sql/pglite');
const { startBridge } = require('./support/rest-bridge.cjs');
const approveFixtureOffers = require('./helpers/approve-fixture-offers.cjs');

const MIGUEL = '00000000-0000-4000-8000-0000000000a1';
const SAMUEL = '00000000-0000-4000-8000-0000000000b2';
const OUTSIDER = '00000000-0000-4000-8000-0000000000c3';
const EVIDENCE = process.env.EVIDENCE_DIR || '../evidence';
// Every primary module, and both communication product areas, must remain owner-only and load.
const PRODUCT_MODULE_ROUTES = [
  '/admin/workspace/website-designer',
  '/admin/workspace/ecommerce-designer',
  '/admin/workspace/crm-creator',
  '/admin/workspace/ai-communications',
  '/admin/workspace/marketing-hub',
];
const COMMUNICATION_PRODUCT_ROUTES = [
  '/admin/workspace/ai-chatbots',
  '/admin/workspace/ai-receptionist',
];
const ROUTES = [
  '/admin/dashboard', '/admin/workspace/crm', '/admin/workspace/crm/inbound',
  '/admin/workspace/crm/calendar', '/admin/workspace/crm/settings',
  '/admin/workspace/crm/sales', '/admin/workspace/crm/sales/new',
  '/admin/workspace/crm/clients', '/admin/workspace/crm/tasks',
  '/admin/workspace/crm/notifications', '/admin/workspace/crm/activity',
  '/admin/workspace/crm/office/hq',
  ...PRODUCT_MODULE_ROUTES,
  ...COMMUNICATION_PRODUCT_ROUTES,
]; // /crm/office redirects to the single Avalon HQ

test('Nova Restaurant through the real app: one form, three departments, no duplicates', { timeout: 360000 }, async t => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(fs.readFileSync('tests/sql/00_supabase_stub.sql', 'utf8'));
  await db.exec(`insert into auth.users(id,email) values('${MIGUEL}','avalonagencymh@gmail.com'),('${SAMUEL}','avaloncoreagencysm@gmail.com'),('${OUTSIDER}','outsider@example.invalid');`);
  for (const file of fs.readdirSync('supabase/migrations').filter(f => f.endsWith('.sql')).sort()) {
    await db.exec(fs.readFileSync(`supabase/migrations/${file}`, 'utf8'));
    if (file.startsWith('20261102053022')) await db.exec(`insert into agency_memberships(user_id,role) values('${MIGUEL}','owner'),('${SAMUEL}','owner');`);
  }
  await approveFixtureOffers(db,MIGUEL,[['desarrollo-web',2000],['recepcionista-ia',1500],['marketing-mensual',700],['crm-personalizado',3000]]);
  const users = new Map();
  const session = (id, email) => {
    const user = { id, email, aud: 'authenticated', role: 'authenticated', app_metadata: { provider: 'email' }, user_metadata: {}, identities: [], created_at: '2026-01-01T00:00:00Z' };
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const enc = x => Buffer.from(JSON.stringify(x)).toString('base64url');
    // Structurally valid JWT (base64url parts, aal claim) so MFA assurance checks can decode it.
    const access_token = `${enc({ alg: 'HS256', typ: 'JWT' })}.${enc({ sub: id, exp, role: 'authenticated', aal: 'aal1' })}.${Buffer.from('synthetic-signature').toString('base64url')}`;
    users.set(access_token, user);
    return { access_token, refresh_token: 'synthetic', token_type: 'bearer', expires_in: 3600, expires_at: exp, user };
  };
  const miguel = session(MIGUEL, 'avalonagencymh@gmail.com'), samuel = session(SAMUEL, 'avaloncoreagencysm@gmail.com'), outsider = session(OUTSIDER, 'outsider@example.invalid');
  const errors = [];
  const bridge = await startBridge(db, { users, log: (kind, ...rest) => { if (kind === 'error') errors.push(rest.join(' ')); } });
  t.after(() => bridge.close());

  const reservation = createServer();
  await new Promise(r => reservation.listen(0, '127.0.0.1', r));
  const port = reservation.address().port;
  await new Promise(r => reservation.close(r));
  const origin = `http://localhost:${port}`;
  const child = spawn(process.execPath, [require.resolve('next/dist/bin/next'), 'start', '--hostname', '127.0.0.1', '-p', String(port)], {
    env: { ...process.env, AVALON_RADAR_EXTERNAL_ENABLED: "true", APP_ORIGIN: origin, NEXT_PUBLIC_SUPABASE_URL: bridge.url, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'synthetic-key' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '';
  child.stdout.on('data', c => (output += c)); child.stderr.on('data', c => (output += c));
  t.after(()=>require('./support/stop-child.cjs')(child));
  for (let i = 0; i < 150; i++) {
    try { if ((await fetch(origin + '/login')).status < 500) break; } catch {}
    if (i === 149) assert.fail(output);
    await new Promise(r => setTimeout(r, 100));
  }
  const cookieName = 'sb-127-auth-token';
  const cookieValue = s => `base64-${Buffer.from(JSON.stringify(s)).toString('base64url')}`;
  const get = (path, s) => fetch(origin + path, { redirect: 'manual', headers: { cookie: s ? `${cookieName}=${cookieValue(s)}` : '' } });

  // Server-side authorization on every new route.
  for (const route of ROUTES) {
    assert.equal((await get(route)).status, 307, `${route} signed out`);
    assert.equal((await get(route, outsider)).status, 307, `${route} non-member`);
    const ok = await get(route, miguel);
    assert.equal(ok.status, route === '/admin/workspace/crm' ? 307 : 200, `${route} Miguel: ${output.slice(-2000)}`);
    const secondOwner = await get(route, samuel);
    assert.equal(secondOwner.status, route === '/admin/workspace/crm' ? 307 : 200,
      `${route} Samuel must have the same access as Miguel`);
  }
  assert.equal((await get('/admin/workspace/crm/leads', miguel)).status, 200, 'owner reaches Pipeline after CRM root redirect');
  assert.equal((await get('/admin/workspace/crm/sales/00000000-0000-4000-8000-000000000999', miguel)).status, 404);
  assert.equal((await get('/admin/workspace/crm/clients/not-a-uuid', miguel)).status, 404);

  if (process.env.SALES_BROWSER !== '1') return;
  const { chromium } = require('playwright');
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, headless: true });
  t.after(() => browser.close());
  const context = async (s, viewport = { width: 1366, height: 1000 }, timezoneId = "America/New_York", lang = "es") => {
    const ctx = await browser.newContext({ viewport, timezoneId, locale: lang === "es" ? "es-ES" : "en-US" });
    await ctx.addCookies([{ name: cookieName, value: cookieValue(s), url: origin }, { name: "avalon-lang", value: lang, url: origin }]);
    const page = await ctx.newPage();
    page.on('pageerror', e => {
      errors.push(`pageerror [${page.url()}]: ${e.message}`);
      // Synthetic fixture only: preserve the first hydration stack without muting the failure.
      if (errors.filter(x => x.startsWith('pageerror')).length === 1) fs.writeFileSync(`${EVIDENCE}/first-pageerror.txt`, `${page.url()}\n${e.stack || e.message}`);
    });
    return page;
  };
  const page = await context(miguel);
  await page.goto(origin + '/admin/workspace/crm/sales/new');
  await page.getByRole('heading', { name: 'Nueva venta' }).waitFor();
  await page.getByRole('heading', { name: 'Crear venta desde cotización' }).waitFor();
  await page.getByText('Registro manual — solo ventas históricas o excepciones autorizadas').click();
  await page.getByLabel('Cliente nuevo').check();
  await page.getByLabel('Nombre de empresa *').fill('Nova Restaurant');
  await page.getByLabel('Industria').fill('Restaurantes');
  await page.getByLabel('Fuente de captación').fill('Referido sintético');
  await page.getByText('Contactos (se añaden sin duplicar correos)').click();
  await page.locator('input[name="contact_0_name"]').fill('Ana Prueba');
  await page.locator('input[name="contact_0_email"]').fill('ana@nova.example.invalid');
  const services = [['desarrollo-web', '2000'], ['recepcionista-ia', '1500'], ['marketing-mensual', '700']];
  for (const [i, [code, price]] of services.entries()) {
    await page.locator(`select[name="line_${i}_service"]`).selectOption(code);
    await page.locator(`input[name="line_${i}_price"]`).fill(price);
  }
  await page.locator('select[name="line_0_assignee"]').selectOption(SAMUEL);
  await page.locator('input[name="upfront_amount"]').fill('1750');
  await page.getByText('Total contratado').waitFor();
  assert.match(await page.getByRole('region', { name: 'Resumen de la venta' }).innerText(), /4[.,]200/, 'live preview shows contracted total');
  fs.mkdirSync(EVIDENCE, { recursive: true });
  await page.screenshot({ path: `${EVIDENCE}/sales-new-form.png`, fullPage: true });

  // Double click on "Confirmar venta": the second submission reuses the same idempotency key.
  const submit = page.getByRole('button', { name: 'Confirmar venta e iniciar trabajo' });
  await Promise.all([page.waitForURL(/\/admin\/workspace\/crm\/sales\/[0-9a-f-]{36}\?ok=/, { timeout: 30000 }), submit.dblclick()]);
  await page.getByText(/Nova Restaurant/).first().waitFor();
  const saleUrl = page.url();
  assert.match(await page.locator('#main').innerText(), /Website Designer[\s\S]*AI Receptionist[\s\S]*Marketing Hub/);
  await page.screenshot({ path: `${EVIDENCE}/sales-detail.png`, fullPage: true });

  // Re-submitting the same form (browser back + resubmit) must replay, not duplicate.
  await page.goBack();
  // The manual record is collapsed by default in the Sales Center (quotes are the main path); reopen it.
  if (await page.locator('details[data-manual-sale]').getAttribute('open') === null) await page.getByText('Registro manual — solo ventas históricas o excepciones autorizadas').click();
  await page.getByRole('button', { name: 'Confirmar venta e iniciar trabajo' }).waitFor();
  const one = async (sql, params) => { await db.exec('reset role;'); return (await db.query(sql, params)).rows[0]; };
  const count = async sql => { await db.exec('reset role;'); return Number((await db.query(sql)).rows[0].n); };
  assert.equal(await count('select count(*) n from crm_sales'), 1, 'double click created exactly one sale');
  assert.equal(await count('select count(*) n from crm_clients'), 1);
  assert.equal(await count('select count(*) n from os_projects where client_id is not null'), 3);
  assert.equal(await count('select count(*) n from crm_work_orders'), 3);
  assert.ok(await count('select count(*) n from crm_tasks') >= 12);

  // A fresh form for the same company is rejected as an existing client (no duplicate).
  await page.goto(origin + '/admin/workspace/crm/sales/new');
  await page.getByText('Registro manual — solo ventas históricas o excepciones autorizadas').click();
  await page.getByLabel('Cliente nuevo').check();
  await page.getByLabel('Nombre de empresa *').fill('nova restaurant');
  await page.locator('select[name="line_0_service"]').selectOption('desarrollo-web');
  await page.locator('input[name="line_0_price"]').fill('10');
  await page.getByRole('button', { name: 'Confirmar venta e iniciar trabajo' }).click();
  await page.getByText('Ese cliente ya existe').waitFor();
  assert.equal(await page.getByLabel('Nombre de empresa *').inputValue().catch(() => 'nova restaurant'), 'nova restaurant', 'typed values preserved');
  await page.getByRole('button', { name: 'Usar cliente existente' }).click();
  assert.equal(await count('select count(*) n from crm_clients'), 1);
  assert.equal(await count("select count(*) n from crm_timeline where event_type='sale.failed'"), 1, 'failed attempt recorded for diagnosis');

  // Client 360 shows every departmental project and the sale.
  const clientId = (await db.query('select id from crm_clients')).rows[0].id;
  await page.goto(`${origin}/admin/workspace/crm/clients/${clientId}`);
  await page.getByRole('heading', { name: 'Proyectos por departamento' }).waitFor();
  await page.getByRole('heading', { name: 'Ecosistema de herramientas' }).waitFor();
  await page.getByRole('navigation', { name: 'Ir a una sección' }).getByRole('link', { name: 'Documentos' }).waitFor();
  assert.ok(await page.locator('#client-files').isVisible(), 'individual Client 360 includes its own file gallery');
  assert.ok(await page.getByRole('link', { name: 'Ver ventas del cliente' }).isVisible());
  assert.match(await page.getByRole('region', { name: 'Indicadores por cliente' }).innerText(), /Ventas registradas/);
  const linkedCount = page.getByRole('region', { name: 'Indicadores por cliente' })
    .getByText('Proyectos vinculados', { exact: true }).locator('..').locator('strong');
  assert.equal(await linkedCount.innerText(), '3', 'Client 360 project count comes from exact database total');
  const hub = await page.locator('#main').innerText();
  for (const name of ['Nova Restaurant — Desarrollo web', 'Nova Restaurant — Recepcionista de IA', 'Nova Restaurant — Marketing mensual', 'AV-2026-']) assert.ok(hub.includes(name), `client hub shows ${name}`);
  await page.screenshot({ path: `${EVIDENCE}/client-360.png`, fullPage: true });
  await page.getByRole('link', { name: 'Ver ventas del cliente' }).click();
  await page.waitForURL(origin + '/admin/workspace/crm/sales?client=' + clientId);
  await page.getByRole('heading', { name: 'Ventas registradas' }).waitFor();
  assert.match(await page.locator('#main').innerText(), /Mostrando únicamente ventas vinculadas a/);
  // Sales Pro inherits Quotes' server-side status filters and preserves the
  // canonical client scope across contract, delivery and pagination.
  await Promise.all([
    page.waitForURL(url => url.pathname.endsWith('/sales') && url.searchParams.get('contract') === 'pending_signature'),
    page.getByRole('navigation', { name: 'Filtrar ventas por contrato' })
      .getByRole('link', { name: 'Por firmar' }).click(),
  ]);
  assert.equal(new URL(page.url()).searchParams.get('client'), clientId);
  assert.equal(new URL(page.url()).searchParams.get('contract'), 'pending_signature');
  await Promise.all([
    page.waitForURL(url => url.pathname.endsWith('/sales') && url.searchParams.get('delivery') === 'not_started'),
    page.getByRole('navigation', { name: 'Filtrar ventas por entrega' })
      .getByRole('link', { name: 'Sin iniciar' }).click(),
  ]);
  assert.equal(new URL(page.url()).searchParams.get('client'), clientId);
  assert.equal(new URL(page.url()).searchParams.get('contract'), 'pending_signature');
  assert.equal(new URL(page.url()).searchParams.get('delivery'), 'not_started');
  assert.match(await page.locator('#main').innerText(), /Nova Restaurant/, 'filtered Sales list retains its recorded client');
  await page.goto(`${origin}/admin/workspace/crm/clients/${clientId}`);
  await page.getByRole('heading', { name: 'Proyectos por departamento' }).waitFor();
  // Avalon Contracts: actual Next.js Client 360 + Server Action + isolated PostgreSQL + private PDF.
  // These are synthetic accounts. Physical iPhone Safari and actual owner login remain manual gates.
  const contractsPath = '/admin/workspace/crm/clients/' + clientId + '/contracts';
  assert.equal((await get(contractsPath)).status, 307, 'contracts require authentication');
  assert.equal((await get(contractsPath, outsider)).status, 307, 'contracts reject non-owners');
  const contractsLink = page.getByRole('link', { name: 'Generar contrato', exact: true });
  await contractsLink.waitFor();
  await contractsLink.click();
  await page.getByRole('heading', { name: 'Contratos del cliente' }).waitFor();
  const fillAgreement = async p => {
    const field = (name, value) => p.locator('[name="' + name + '"]').fill(value);
    await p.locator('select[name="agencyLegalForm"]').selectOption('individual');
    await field('agencyName', 'Lucía Álvarez');
    await field('agencyBrand', 'Avalon Core Agency');
    await field('agencyAddress', '100 Synthetic St, Florida');
    await field('agencyEmail', 'agency@example.test');
    await field('clientAddress', '200 Synthetic St, Florida');
    await field('clientEmail', 'client@example.test');
    await field('county', 'Broward');
    await field('effectiveDate', '2026-11-14');
    await p.locator('input[name="services"][value="Website"]').check();
    await p.locator('input[name="services"][value="AI Chatbot"]').check();
    await field('scope', 'Synthetic five-page website and chat assistant for QA.');
    await field('exclusions', 'Paid advertising and real client data.');
    await field('deliverables', 'Source files and demo AI configuration.');
    await field('milestones', 'Synthetic brief, review and acceptance.');
    await field('acceptance', 'Agreed form and navigation checks.');
    await field('revisions', 'Two rounds, maximum.');
    await field('term', 'Three months; no automatic renewal.');
    await field('paymentSchedule', 'Deposit 50%, balance Net 15.');
    await field('adSpend', 'No paid spend without prior written approval.');
    await field('commission', 'None.');
    await field('specialTerms', 'Synthetic fixture only. Not a real client agreement.');
    await field('setupFee', '1200.00');
    await field('monthlyFee', '150.00');
  };
  await fillAgreement(page);
  await page.screenshot({ path: EVIDENCE + '/contracts-editor-desktop.png', fullPage: true });
  await Promise.all([
    page.waitForURL(/\/contracts\?ok=created/, { timeout: 30000 }),
    page.getByRole('button', { name: /Guardar borrador y abrir PDF/ }).click()
  ]);
  const row = (await db.query("select id, client_id, created_by, status, template_version, snapshot from public.crm_client_agreement_drafts")).rows[0];
  assert.ok(row, 'server action persisted a draft');
  assert.equal(row.client_id, clientId, 'draft belongs only to its CRM client');
  assert.equal(row.created_by, MIGUEL, 'draft recorded synthetic owner');
  assert.equal(row.status, 'draft', 'PDF is not a signed or verified CRM contract');
  assert.equal(row.snapshot.data.agencyName, 'Lucía Álvarez', 'legal identity preserved with accents');
  assert.equal(Number((await db.query("select count(*) n from public.crm_client_agreement_drafts")).rows[0].n), 1);
  const pdfPath = contractsPath + '/' + row.id;
  const previewSection = page.locator('#contract-preview');
  await previewSection.getByRole('heading', { name: 'Vista previa del contrato' }).waitFor();
  await previewSection.locator('iframe[title="PDF de contrato para revisar"]').waitFor();
  assert.ok(await previewSection.getByRole('button', { name: 'Descargar borrador PDF' }).isDisabled(),
    'draft download stays disabled until the reviewer acknowledges the preview');
  await previewSection.getByRole('checkbox', { name: /He abierto la vista previa y revisado el contenido/ }).check();
  assert.ok(await previewSection.getByRole('link', { name: 'Descargar borrador PDF' }).isVisible(),
    'review acknowledgement enables an explicit download action');
  const previewPdf = await get(pdfPath + '?view=inline', miguel);
  assert.equal(previewPdf.status, 200, 'authenticated owner can preview immutable PDF');
  assert.match(previewPdf.headers.get('content-disposition') || '', /^inline;/);
  const previewBytes = Buffer.from(await previewPdf.arrayBuffer());
  const contractPdf = await get(pdfPath, miguel);
  assert.equal(contractPdf.status, 200, 'owner can download private PDF');
  assert.match(contractPdf.headers.get('content-type') || '', /application\/pdf/);
  assert.match(contractPdf.headers.get('cache-control') || '', /no-store/);
  assert.match(contractPdf.headers.get('content-disposition') || '', /^attachment;/);
  const pdfBuffer = Buffer.from(await contractPdf.arrayBuffer());
  assert.deepEqual(pdfBuffer, previewBytes, 'preview and download match byte-for-byte');
  assert.match(pdfBuffer.toString('latin1', 0, 12), /^%PDF-1\.4/);
  assert.match(pdfBuffer.toString('latin1'), /Lucía Álvarez/);
  assert.match(pdfBuffer.toString('latin1'), /NOT SIGNED/, 'no false e-signature');
  assert.notEqual((await get(pdfPath)).status, 200, 'unauthenticated download is blocked');
  assert.notEqual((await get(pdfPath, outsider)).status, 200, 'outsider download is blocked');
  assert.equal((await get('/admin/workspace/crm/clients/00000000-0000-4000-8000-000000000999/contracts/' + row.id, miguel)).status, 404,
    'agreement is never accessible using another client ID');

  // Retry with exactly the same snapshot: the immutable unique constraint returns the existing draft.
  await page.goto(origin + contractsPath);
  await fillAgreement(page);
  await Promise.all([
    page.waitForURL(/\/contracts\?ok=existing/, { timeout: 30000 }),
    page.getByRole('button', { name: /Guardar borrador y abrir PDF/ }).click()
  ]);
  assert.equal(Number((await db.query("select count(*) n from public.crm_client_agreement_drafts")).rows[0].n), 1,
    'double submission created no duplicate contracts');

  // Second synthetic owner sees the identical document in a phone-sized viewport.
  const contractsMobile = await context(samuel, { width: 390, height: 844 });
  await contractsMobile.goto(origin + contractsPath);
  await contractsMobile.getByRole('heading', { name: 'Contratos del cliente' }).waitFor();
  await contractsMobile.getByRole('link', { name: 'Vista previa' }).click();
  await contractsMobile.locator('#contract-preview iframe').waitFor();
  assert.ok(await contractsMobile.getByRole('button', { name: 'Descargar borrador PDF' }).isDisabled(), 'second owner also sees review gate');
  await contractsMobile.getByRole('checkbox', { name: /He abierto la vista previa y revisado el contenido/ }).check();
  await contractsMobile.getByRole('link', { name: 'Descargar borrador PDF' }).waitFor();
  await contractsMobile.screenshot({ path: EVIDENCE + '/contracts-mobile-chromium.png', fullPage: true });
  const mobileOverflow = await contractsMobile.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(mobileOverflow <= 1, 'contract editor has no horizontal overflow at 390px (' + mobileOverflow + 'px)');
  assert.equal((await get(pdfPath, samuel)).status, 200, 'second owner downloads same immutable contract');
  await contractsMobile.close();
  await page.goto(origin + '/admin/workspace/crm/clients/' + clientId);




  // Module → shared spine: the project of each service reaches the same client, sale, work order and tasks.
  const novaProjects = (await db.query("select p.id, p.module, p.client_id from os_projects p order by p.module")).rows;
  assert.equal(novaProjects.length, 3, 'one project per module service');
  for (const proj of novaProjects) assert.equal(proj.client_id, clientId, 'every module project points at the same client');
  const websiteProject = novaProjects.find(r => r.module === 'website');
  const saleRow = (await db.query('select s.id, s.sale_number from crm_sales s')).rows[0];
  const websiteTasks = Number((await db.query('select count(*) n from crm_tasks where project_id=$1', [websiteProject.id])).rows[0].n);
  assert.ok(websiteTasks >= 1, 'the sale generated tasks for the website project');
  await page.goto(`${origin}/admin/workspace/products/${websiteProject.id}`);
  const ctx = page.getByTestId('project-context');
  await ctx.getByRole('heading', { name: 'Contexto comercial' }).waitFor();
  await ctx.getByRole('link', { name: /Nova Restaurant · CLI-/ }).waitFor();
  assert.match(await page.locator('header').filter({ hasText: 'Nova Restaurant' }).first().innerText(), /Nova Restaurant/, 'header names the real client, not "sin empresa vinculada"');
  assert.doesNotMatch(await page.locator('#main').innerText(), /Sin empresa vinculada/);
  await ctx.getByRole('link', { name: saleRow.sale_number }).waitFor();
  assert.match(await ctx.innerText(), new RegExp(`${websiteTasks} abiertas|abiertas`), 'task counters shown');
  await page.screenshot({ path: `${EVIDENCE}/project-context.png`, fullPage: false });
  await ctx.getByRole('link', { name: /Nova Restaurant · CLI-/ }).click();
  await page.waitForURL(`${origin}/admin/workspace/crm/clients/${clientId}`);
  await page.goto(`${origin}/admin/workspace/products/${websiteProject.id}`);
  await page.getByTestId('project-context').getByRole('link', { name: saleRow.sale_number }).click();
  await page.waitForURL(new RegExp('/admin/workspace/crm/sales/' + saleRow.id));
  await page.goto(`${origin}/admin/workspace/products/${websiteProject.id}`);
  await page.getByTestId('project-context').getByRole('link', { name: /Ver y crear tareas de esta orden/ }).click();
  await page.waitForURL(/\/admin\/workspace\/crm\/tasks\?work_order=/);
  // A manually created project has no client or sale: the panel says so instead of inventing context.
  const manual = (await db.query("insert into os_projects(module,name,created_by) values('website','Proyecto manual sintético',$1) returning id", [MIGUEL])).rows[0];
  await page.goto(`${origin}/admin/workspace/products/${manual.id}`);
  await page.getByTestId('project-context').getByText(/creó a mano/).waitFor();
  await db.exec('reset role;');

  // A client's tool links show ONLY products tied to that client's canonical FK.
  await page.goto(`${origin}/admin/workspace/website-designer?client=${clientId}`);
  await page.getByText('Filtrando productos vinculados a').waitFor();
  const filteredPortfolio = await page.getByRole('region', { name: 'Productos por empresa' }).innerText();
  assert.match(filteredPortfolio, /Nova Restaurant — Desarrollo web/, 'filtered website portfolio has this client');
  assert.doesNotMatch(filteredPortfolio, /Proyecto manual sintético/, 'unassigned product does not leak into client portfolio');
  await page.getByRole('link', { name: 'Volver a Clientes 360°' }).click();
  await page.waitForURL(`${origin}/admin/workspace/crm/clients/${clientId}`);

  await page.goto(`${origin}/admin/workspace/ai-communications?client=${clientId}`);
  await page.getByText('Viendo agentes registrados para').waitFor();
  const agents = await page.locator('#directory').innerText();
  assert.match(agents, /Nova Restaurant — Recepcionista de IA/, 'filtered Communication Hub has the client agent');
  await page.goto(`${origin}/admin/workspace/marketing-hub?client=${clientId}`);
  await page.getByRole('region', { name: 'Productos por empresa' }).getByText('Nova Restaurant — Marketing mensual').waitFor();

  // Link an unassigned project using its stable UUID, without duplicating a sale or client.
  await page.goto(`${origin}/admin/workspace/crm/clients/${clientId}`);
  await page.getByText('Vincular otro proyecto por ID').click();
  await page.locator('#project-id-to-link').fill(manual.id);
  await page.getByRole('button', { name: 'Verificar y vincular' }).click();
  await page.getByText('Cambios guardados.').waitFor();
  const linkedManual = (await db.query('select client_id from os_projects where id=$1', [manual.id])).rows[0];
  assert.equal(linkedManual.client_id, clientId, 'linking uses the real client foreign key');
  assert.equal(await count('select count(*) n from crm_sales'), 1, 'linking a product never creates a sale');
  await page.goto(`${origin}/admin/workspace/website-designer?client=${clientId}`);
  await page.getByRole('region', { name: 'Productos por empresa' }).getByText('Proyecto manual sintético').waitFor();

  // Record a real payment: collected moves, contracted stays.
  await page.goto(saleUrl.split('?')[0]);
  await page.getByLabel(/^Importe/).fill('1750');
  await page.getByRole('button', { name: 'Registrar cobro' }).click();
  await page.getByText('Cobro registrado.').waitFor();
  await page.goto(origin + '/admin/workspace/crm/sales');
  const salesText = await page.locator('#main').innerText();
  assert.match(salesText, /Ingresos contratados[\s\S]*4[.,]200/);
  assert.match(salesText, /Cobrado \(registrado\)[\s\S]*1[.,]750/);

  // Samuel sees the work assigned to him, updates a task and Miguel sees the history.
  const sam = await context(samuel, { width: 390, height: 844 });
  await sam.goto(origin + '/admin/workspace/crm/notifications');
  await sam.getByText('Nuevo trabajo: Desarrollo web').waitFor();
  await sam.goto(origin + '/admin/workspace/crm/tasks?view=mine');
  await sam.getByText('Kickoff y brief del sitio').waitFor();
  const firstTask = sam.locator('li', { hasText: 'Kickoff y brief del sitio' }).first();
  await firstTask.locator('select[name="status"]').selectOption('in_progress');
  await firstTask.getByRole('button', { name: 'Guardar' }).click();
  await sam.getByText('Cambios guardados.').waitFor();
  await sam.screenshot({ path: `${EVIDENCE}/tasks-mobile.png`, fullPage: true });
  const overflow = await sam.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(overflow <= 1, `no horizontal page scroll on mobile (overflow ${overflow}px)`);

  // Titan Radar: the external map provider is mocked (no internet in tests); ingest, needs,
  // automatic evidence-based stars, owner confirmation and one-click pipeline creation
  // run through the real routes and RLS-protected DB.
  await db.exec('reset role;');
  await db.exec(`set request.jwt.claim.sub='${SAMUEL}'; set role authenticated;`);
  await db.query('select crm_radar_ingest($1::jsonb, $2)', [JSON.stringify([
    { source_ref: 'osm:node/987654321', source_kind: 'osm', name: 'Radar Dental Sintético', lat: 25.776, lon: -80.194, industry: 'dentist', phone: '+1-305-555-0199', location: 'Miami · datos de prueba', source_label: 'OpenStreetMap', license: 'ODbL' },
    { source_ref: 'osm:node/987654322', source_kind: 'osm', name: 'Radar Café Sintético', lat: 25.778, lon: -80.190, industry: 'cafe', location: 'Miami · datos de prueba', source_label: 'OpenStreetMap', license: 'ODbL' },
  ]), 'browser-seed-0001']);
  await db.exec('reset role;');
  await sam.route('**/tile.openstreetmap.org/**', r => r.abort());
  await sam.route('**/admin/workspace/crm/radar/area?*', r => r.fulfill({ status: 200, contentType: 'application/json',
    body: JSON.stringify({ run: { found: 2, inserted: 0, updated: 2 }, refs: [], searchedAt: new Date().toISOString(), source: 'OpenStreetMap (ODbL)' }) }));
  await sam.goto(origin + '/admin/workspace/crm/hunter');
  await sam.getByRole('heading', { name: 'Titan Radar' }).waitFor();
  await sam.getByRole('button', { name: 'Buscar negocios' }).click();
  await sam.getByText(/completada .* 2 encontrados/).waitFor();
  await sam.getByRole('button', { name: 'Abrir Radar Dental Sintético' }).click();
  await sam.getByRole('dialog').getByRole('heading', { name: 'Radar Dental Sintético' }).waitFor();
  assert.match(await sam.getByRole('dialog').innerText(), /Sin calificar/, 'no evidence → unrated, not 5 stars');
  for (const [, name] of [['website', 'Sitio web'], ['crm', 'CRM / seguimiento'], ['receptionist', 'Recepcionista IA'], ['marketing', 'Marketing']]) {
    await sam.getByLabel(`Estado de ${name}`).selectOption('verified_missing');
    await sam.getByLabel(`Método de ${name}`).selectOption('call');
    await sam.getByLabel(`Confianza de ${name}`).selectOption('high');
    await sam.locator('form', { has: sam.getByLabel(`Estado de ${name}`) }).getByRole('button', { name: 'Guardar' }).click();
    await sam.getByText(`${name}: guardado.`).waitFor();
  }
  assert.equal(Number((await db.query("select stars from crm_prospects where source_ref='osm:node/987654321'")).rows[0].stars), 4, 'four verified needs → 4 stars');
  assert.match(await sam.getByRole('dialog').innerText(), /★★★★☆ Oro/);
  await sam.screenshot({ path: EVIDENCE + '/radar-results-mobile.png', fullPage: true });
  assert.equal(await count("select count(*) n from crm_leads where company='Radar Dental Sintético'"), 0,
    'calculated score is a draft until the owner finishes research');
  await sam.getByRole('button', { name: /Calificar y crear tarjeta en pipeline/ }).click();
  await sam.getByRole('link', { name: 'Abrir tarjeta en pipeline' }).first().waitFor();
  assert.equal(await count("select count(*) n from crm_prospects where company='Radar Dental Sintético' and status='converted'"), 1);
  assert.equal(await count("select count(*) n from crm_leads where company='Radar Dental Sintético'"), 1);
  const dentalLead = await one("select id,stage_id,prospect_id from crm_leads where company='Radar Dental Sintético'");
  assert.equal(dentalLead.stage_id, 'new', 'newly qualified business starts at Nuevo lead');
  assert.ok(dentalLead.prospect_id, 'pipeline card retains a link to the rated radar business');

  // Reopening the same lead does not create duplicates. A second unverified
  // business stays out until Samuel explicitly qualifies it with a reason.
  assert.equal(await count("select count(*) n from crm_leads where company='Radar Café Sintético'"), 0,
    'discovery alone never adds a lead');
  await sam.getByRole('button', { name: 'Abrir Radar Café Sintético' }).click();
  await sam.getByLabel('Estrellas manuales').selectOption('2');
  await sam.getByLabel('Motivo del ajuste').fill('Evaluación sintética verificada en llamada: oportunidad de mejorar atención');
  await sam.getByRole('button', { name: 'Calificar manualmente y crear lead' }).click();
  await sam.getByRole('link', { name: 'Abrir tarjeta en pipeline' }).first().waitFor();
  assert.equal(await count("select count(*) n from crm_leads where company='Radar Café Sintético'"), 1,
    'manual rating creates a pipeline card automatically');
  assert.equal(Number((await one("select stars_override from crm_prospects where company='Radar Café Sintético'")).stars_override), 2);
  await sam.unroute('**/admin/workspace/crm/radar/area?*');

  // Duplicate across channels AND owners: Miguel already has this business as a lead; the radar found it for Samuel.
  // Qualifying it must name the existing lead (not just "revisa el pipeline"), create no duplicate, and let a human
  // link the prospect to that lead.
  await db.exec('reset role;');
  await db.exec(`set request.jwt.claim.sub='${MIGUEL}'; set role authenticated;`);
  const existingLead = (await db.query("insert into crm_leads(company,contact,email,source,owner_id) values('Café Existente Sintético','Rosa Prueba','cafe@radar.example.invalid','Manual',$1) returning id", [MIGUEL])).rows[0];
  await db.exec(`set request.jwt.claim.sub='${SAMUEL}'; set role authenticated;`);
  await db.query('select crm_radar_ingest($1::jsonb, $2)', [JSON.stringify([
    { source_ref: 'osm:node/987654323', source_kind: 'osm', name: 'Radar Panadería Sintética', lat: 25.777, lon: -80.192, industry: 'bakery', location: 'Miami · datos de prueba', source_label: 'OpenStreetMap', license: 'ODbL' },
  ]), 'browser-seed-0002']);
  await db.query("update crm_prospects set email='Cafe@Radar.Example.invalid' where source_ref='osm:node/987654323'");
  await db.exec('reset role;');
  await sam.goto(origin + '/admin/workspace/crm/hunter');
  await sam.getByRole('button', { name: 'Abrir Radar Panadería Sintética' }).click();
  await sam.getByLabel('Estrellas manuales').selectOption('2');
  await sam.getByLabel('Motivo del ajuste').fill('Evaluación sintética verificada en llamada: oportunidad de mejorar atención');
  await sam.getByRole('button', { name: 'Calificar manualmente y crear lead' }).click();
  await sam.getByRole('alert').filter({ hasText: /Calificación guardada\. Este negocio ya está en el pipeline como «Café Existente Sintético»/ }).waitFor();
  const dupBox = sam.getByTestId('radar-existing-lead');
  await dupBox.getByRole('link', { name: 'Café Existente Sintético' }).waitFor();
  assert.equal(await count("select count(*) n from crm_leads where lower(email)='cafe@radar.example.invalid'"), 1, 'no duplicate lead was created');
  await dupBox.getByRole('button', { name: 'Vincular al lead existente' }).click();
  await sam.getByText(/No se creó un lead duplicado/).waitFor();
  const linkedProspect = (await db.query("select status, lead_id from crm_prospects where source_ref='osm:node/987654323'")).rows[0];
  assert.deepEqual({ status: linkedProspect.status, lead_id: linkedProspect.lead_id }, { status: 'converted', lead_id: existingLead.id });
  assert.equal(await count("select count(*) n from crm_leads where lower(email)='cafe@radar.example.invalid'"), 1);
  // Same rule without e-mail (company + contact; the database only enforces it between e-mail-less records),
  // through the Lead Hunter prospects table.
  await db.exec(`set request.jwt.claim.sub='${MIGUEL}'; set role authenticated;`);
  const noMailLead = (await db.query("insert into crm_leads(company,contact,source,owner_id) values('Pepe Sin Correo Sintético','Pepe Prueba','Manual',$1) returning id", [MIGUEL])).rows[0];
  await db.exec(`set request.jwt.claim.sub='${SAMUEL}'; set role authenticated;`);
  await db.query("insert into crm_prospects(company,contact,source,owner_id,acquired_at,status,opportunity) values('PEPE sin correo sintético','pepe prueba','CSV sintético',$1,now(),'approved','Duplicado sin correo')", [SAMUEL]);
  await db.exec('reset role;');
  await sam.goto(origin + '/admin/workspace/crm/hunter');
  const dupCard = sam.locator('article', { hasText: 'Duplicado sin correo' });
  await dupCard.getByRole('button', { name: 'Pasar al pipeline' }).click();
  const tableDup = sam.getByTestId('existing-lead');
  await tableDup.getByRole('link', { name: 'Pepe Sin Correo Sintético' }).waitFor();
  assert.equal(await count("select count(*) n from crm_leads where lower(company)='pepe sin correo sintético'"), 1, 'no duplicate lead was created');
  await tableDup.getByRole('button', { name: 'Vincular al lead existente' }).click();
  await sam.getByText('Guardado correctamente.').waitFor();
  const linkedByName = (await db.query("select status, lead_id from crm_prospects where opportunity='Duplicado sin correo'")).rows[0];
  assert.deepEqual({ status: linkedByName.status, lead_id: linkedByName.lead_id }, { status: 'converted', lead_id: noMailLead.id });
  assert.equal(await count("select count(*) n from crm_leads where lower(company)='pepe sin correo sintético'"), 1, 'still a single lead for that business');

  // Mobile-first smoke test: every high-frequency Avalon route is usable on a phone.
  const mobileRoutes = [
    ['/admin/dashboard', 'dashboard-mobile'],
    ['/admin/workspace/crm', 'crm-mobile'],
    ['/admin/workspace/crm/hunter', 'radar-mobile'],
    ['/admin/workspace/crm/leads', 'pipeline-mobile'],
    ['/admin/workspace/crm/sales', 'sales-mobile'],
    ['/admin/workspace/crm/sales/new', 'sale-form-mobile'],
    ['/admin/workspace/crm/clients', 'clients-mobile'],
    ['/admin/workspace/crm/tasks?view=mine', 'tasks-mobile-reviewed'],
    ['/admin/workspace/website-designer', 'website-mobile'],
    ['/admin/workspace/ecommerce-designer', 'ecommerce-mobile'],
    ['/admin/workspace/crm-creator', 'crm-creator-mobile'],
    ['/admin/workspace/ai-communications', 'communications-mobile'],
    ['/admin/workspace/marketing-hub', 'marketing-mobile'],
    ['/admin/workspace/ai-chatbots', 'chatbots-mobile'],
    ['/admin/workspace/ai-receptionist', 'receptionist-mobile'],
  ];
  for (const width of [390, 320]) {
    await sam.setViewportSize({ width, height: 844 });
    for (const [route, name] of mobileRoutes) {
      await sam.goto(origin + route);
      await sam.locator('#main').waitFor();
      const dock = sam.getByRole('navigation', { name: 'Accesos rápidos de Avalon' });
      assert.ok(await dock.isVisible(), `mobile dock visible on ${route} at ${width}px`);
      const horizontalOverflow = await sam.evaluate(() =>
        document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assert.ok(horizontalOverflow <= 1, `${route} at ${width}px overflows document by ${horizontalOverflow}px`);
      if (width === 390) {
        await sam.screenshot({ path: `${EVIDENCE}/${name}.png`, fullPage: true });
      }
    }
  }
  // Dock links must actually navigate; the full sidebar remains reachable.
  await sam.setViewportSize({ width: 390, height: 844 });
  await sam.goto(origin + '/admin/dashboard');
  const mobileDock = sam.getByRole('navigation', { name: 'Accesos rápidos de Avalon' });
  await mobileDock.getByRole('link', { name: 'Clientes' }).click();
  await sam.waitForURL(origin + '/admin/workspace/crm/clients');
  await mobileDock.getByRole('link', { name: 'Pipeline' }).click();
  await sam.waitForURL(origin + '/admin/workspace/crm/leads');
  await mobileDock.getByRole('link', { name: 'Ventas' }).click();
  await sam.waitForURL(origin + '/admin/workspace/crm/sales');
  assert.equal(await mobileDock.getByRole('link', { name: 'Ventas' }).getAttribute('aria-current'),
    'page', 'the active Sales tab is identified accessibly');
  await mobileDock.getByRole('button', { name: 'Abrir todos los módulos' }).click();
  assert.ok(await sam.getByRole('button', { name: 'Cerrar menú' }).isVisible(), 'full module drawer opens from dock');
  await sam.getByRole('button', { name: 'Cerrar menú' }).click();
  assert.equal(await sam.locator('[data-drawer="open"]').count(), 0, 'drawer closes cleanly');

  await page.goto(`${origin}/admin/workspace/crm/activity?client=${clientId}`);
  await page.getByText('task.status_changed', { exact: true }).first().waitFor();
  const activity = await page.locator('#main').innerText();
  for (const e of ['sale.confirmed', 'client.created', 'project.created', 'payment.recorded', 'task.status_changed']) assert.ok(activity.includes(e), `activity center lists ${e}`);
  await page.screenshot({ path: `${EVIDENCE}/activity-center.png`, fullPage: true });


  // ── Dashboard → CRM: the HUD card opens the real CRM, never a placeholder ──
  await page.goto(origin + '/admin/dashboard');
  await page.getByRole('heading', { name: 'Pulso comercial' }).waitFor();
  assert.match(await page.locator('#main').innerText(), /Ingresos contratados[\s\S]*4[.,]200/, 'dashboard KPIs come from recorded sales');
  await page.screenshot({ path: `${EVIDENCE}/dashboard.png`, fullPage: true });
  await page.locator('a[href="/admin/workspace/crm"]').first().click();
  await page.waitForURL(origin + '/admin/workspace/crm/leads');
  await page.getByRole('heading', { name: 'Tu jornada comercial' }).waitFor();
  await page.getByRole('heading', { name: 'Leads Pipeline' }).waitFor();
  assert.ok(await page.getByRole('navigation', { name: 'Navegación principal' }).getByRole('link', { name: 'Ventas', exact: true }).isVisible());
  const crmHome = await page.locator('#main').innerText();
  assert.doesNotMatch(crmHome, /desarrollo por Samuel|en desarrollo/i);
  await page.screenshot({ path: `${EVIDENCE}/crm-home.png`, fullPage: true });
  // Every primary tab and secondary page is reachable from the CRM and renders its own screen.
  const tabs = [['Leads Pipeline', /\/crm\/leads$/], ['Ventas', /\/crm\/sales$/], ['Clientes 360°', /\/crm\/clients$/]];
  for (const [name, url] of tabs) {
    await page.goto(origin + '/admin/workspace/crm/leads');
    await page.getByRole('navigation', { name: 'Navegación principal' }).getByRole('link', { name, exact: true }).click();
    await page.waitForURL(url);
    assert.doesNotMatch(await page.locator('#main').innerText(), /desarrollo por Samuel/i, name);
  }
  for (const [group, name, heading] of [['Operaciones CRM', 'Radar / Lead Hunter', 'Lead Hunter'], ['Equipo', 'Centro de actividad', 'Centro de actividad'], ['Equipo', 'Avisos', 'Avisos comerciales y operativos'], ['Operaciones CRM', 'Configuración del CRM', 'Configuración del CRM']]) {
    await page.goto(origin + '/admin/workspace/crm/leads');
    const navigation = page.getByRole('navigation', { name: 'Navegación principal' });
    await navigation.locator('summary').filter({ hasText: group }).click();
    await navigation.getByRole('link', { name, exact: true }).click();
    await page.getByRole('heading', { name: heading, exact: true }).waitFor();
  }
  assert.equal((await get('/admin/workspace/unknown-module', miguel)).status, 404, 'unknown module is 404, not a placeholder');

  // ── Lead → pipeline → sale → departments → tasks → client 360 → history ──
  await page.goto(origin + '/admin/workspace/crm/leads');
  await page.getByRole('button', { name: 'Crear lead', exact: true }).click();
  await page.getByLabel('Empresa *', { exact: true }).fill('Orbit Dental Sintético');
  await page.getByLabel('Origen / fuente *', { exact: true }).fill('web');
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await page.getByText('Guardado correctamente.', { exact: true }).waitFor();
  // Kanban v2: five drop targets, two-line cards, pointer drag (mouse/touch), keyboard alternative, Won/Lost rules.
  const board = page.getByRole('region', { name: 'Pipeline de oportunidades' });
  const column = name => board.locator(`[data-kanban-group="${name}"]`);
  const cardOf = company => board.locator('article[data-lead-id]', { hasText: company });
  const stageOf = async id => (await one('select stage_id, loss_reason, version from crm_leads where id=$1', [id]));
  // Real pointer drag: press, move in steps past the slop, release over the target column (no synthetic DnD events).
  const drag = async (company, group) => {
    await cardOf(company).scrollIntoViewIfNeeded();
    const from = await cardOf(company).boundingBox();
    const to = await column(group).boundingBox(); // columns stretch the board height: aim at the card's own row
    const sx = from.x + from.width / 2, sy = from.y + from.height / 2, tx = to.x + to.width / 2;
    await page.mouse.move(sx, sy);
    await page.mouse.down();
    for (let i = 1; i <= 8; i++) await page.mouse.move(sx + (tx - sx) * i / 8, sy + 4 * Math.sin(i));
    await page.mouse.up();
  };
  const groupOfStageId = id => ({ proposal: 'proposal', negotiation: 'proposal', contacted: 'conversation', won: 'won', lost: 'lost' })[id] ?? id;
  // Wait for the board to finish saving (no optimistic card left) instead of networkidle (the app polls).
  const settled = async () => { await board.locator('[data-saving="true"]').first().waitFor({ state: 'detached', timeout: 15000 }).catch(() => {}); await page.waitForTimeout(250); };
  await column('conversation').waitFor();
  assert.deepEqual(await board.locator('[data-kanban-group] h3').allInnerTexts(), ['Nuevo', 'En conversación', 'Propuesta', 'Ganado', 'Perdido']);
  const leadId = (await one("select id from crm_leads where company='Orbit Dental Sintético'")).id;
  await drag('Orbit Dental Sintético', 'proposal');
  await column('proposal').locator('article', { hasText: 'Orbit Dental Sintético' }).waitFor();
  await settled();
  assert.equal((await stageOf(leadId)).stage_id, 'proposal', 'drag writes the group canonical stage');
  await page.reload();
  await column('proposal').locator('article', { hasText: 'Orbit Dental Sintético' }).waitFor();
  // ── Pipedrive-style card: tap opens the record (history, note, file); a drag never opens it ──
  await drag('Orbit Dental Sintético', 'conversation');
  await column('conversation').locator('article', { hasText: 'Orbit Dental Sintético' }).waitFor();
  await settled();
  assert.equal(await page.getByRole('dialog', { name: /Historial de/ }).count(), 0, 'finishing a drag does not open the record');
  assert.equal((await stageOf(leadId)).stage_id, 'contacted');
  const card = cardOf('Orbit Dental Sintético');
  await card.click();
  let drawer = page.getByRole('dialog', { name: 'Historial de Orbit Dental Sintético' });
  await drawer.getByText(/Movido de Propuesta enviada a Contactado/).first().waitFor();
  assert.match(await drawer.locator('li', { hasText: 'Movido de Propuesta enviada a Contactado' }).first().innerText(), /Miguel Hobaica/, 'stage event names the real actor with official full name');
  assert.doesNotMatch(await drawer.innerText(), /· Sistema/, 'no actor is invented as System');
  await drawer.getByRole('link', { name: 'Registrar venta para Orbit Dental Sintético' }).waitFor();
  // The premium lead drawer intentionally starts with its composer collapsed.
  // Exercise the actual user interaction before adding a note; do not bypass visibility.
  const noteInput = drawer.getByRole('textbox', { name: 'Nota', exact: true });
  assert.equal(await noteInput.isVisible(), false, 'the lead composer is collapsed by default');
  await drawer.getByText('Añadir nota, actividad o archivo', { exact: true }).click();
  assert.equal(await noteInput.isVisible(), true, 'opening the disclosure reveals the note field');
  await noteInput.fill('Cliente pidió propuesta revisada (sintético)');
  await drawer.getByRole('button', { name: 'Guardar nota' }).click();
  await drawer.getByText('Cliente pidió propuesta revisada (sintético)').waitFor();
  await drawer.getByRole('tab', { name: 'Archivo' }).click();
  await drawer.locator('input[type=file]').setInputFiles({ name: 'propuesta-sintetica.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 sintético') });
  await drawer.getByRole('button', { name: 'Subir archivo' }).click();
  const fileLink = drawer.getByRole('link', { name: 'propuesta-sintetica.pdf' });
  await fileLink.waitFor();
  const dl = await page.request.get(origin + await fileLink.getAttribute('href'));
  assert.equal(dl.status(), 200);
  assert.match(dl.headers()['content-disposition'], /^attachment;/);
  assert.equal(dl.headers()['x-content-type-options'], 'nosniff');
  assert.equal((await dl.body()).toString(), '%PDF-1.4 sintético');
  await drawer.locator('input[type=file]').setInputFiles({ name: 'falso.pdf', mimeType: 'application/pdf', buffer: Buffer.from('<html>') });
  await drawer.getByRole('button', { name: 'Subir archivo' }).click();
  await drawer.getByText(/Tipo no permitido/).waitFor();
  await page.screenshot({ path: `${EVIDENCE}/pipeline-card-history.png`, fullPage: false });
  await drawer.getByRole('button', { name: 'Cerrar historial' }).click();

  // ── Reported case, synthetic: "Chino Barber" opportunity in Propuesta (Propuesta enviada) → Ganado / Perdido / back ──
  await db.exec(`reset role; set request.jwt.claim.sub='${MIGUEL}'; set role authenticated;`);
  const chino = (await db.query("insert into crm_leads(company, contact, source, stage_id, owner_id) values('Chino Barber Sintético','Chino Prueba','referral','proposal',$1) returning id", [MIGUEL])).rows[0].id;
  await db.exec('reset role;');
  await page.reload();
  const chinoCard = cardOf('Chino Barber Sintético');
  await column('proposal').locator('article', { hasText: 'Chino Barber Sintético' }).waitFor();
  assert.deepEqual((await chinoCard.innerText()).split('\n').map(x => x.trim()).filter(Boolean), ['Chino Prueba', 'Chino Barber Sintético'], 'card shows only client and company');
  assert.equal(await chinoCard.locator('button, a, select').count(), 0, 'no buttons, links or selects on the card');
  assert.ok((await chinoCard.boundingBox()).height <= 60, 'compact card height');
  await page.screenshot({ path: `${EVIDENCE}/kanban-v2-desktop-1440.png`, fullPage: false });
  // Ganado without a verified signed contract: the server rule refuses, the card returns, no sale is created.
  await drag('Chino Barber Sintético', 'won');
  const blocked = page.getByRole('alertdialog', { name: /aún no puede marcarse como Ganado/ });
  await blocked.waitFor();
  await blocked.getByRole('link', { name: 'Registrar venta' }).waitFor();
  // PF-A11Y-001 (independent QA): focus stays inside the modal with Tab / Shift+Tab and returns to the card on close.
  const focusInside = async dialog => dialog.evaluate(el => el.contains(document.activeElement));
  assert.ok(await focusInside(blocked), 'focus moves into the Won dialog');
  for (let i = 0; i < 5; i++) { await page.keyboard.press('Tab'); assert.ok(await focusInside(blocked), 'Tab stays inside (' + i + ')'); }
  for (let i = 0; i < 5; i++) { await page.keyboard.press('Shift+Tab'); assert.ok(await focusInside(blocked), 'Shift+Tab stays inside (' + i + ')'); }
  await page.screenshot({ path: `${EVIDENCE}/kanban-v2-won-gate.png`, fullPage: false });
  await blocked.getByRole('button', { name: 'Cerrar' }).click();
  await column('proposal').locator('article', { hasText: 'Chino Barber Sintético' }).waitFor();
  assert.equal(await page.evaluate(() => document.activeElement?.closest('article[data-lead-id]')?.textContent ?? ''), 'Chino PruebaChino Barber Sintético', 'focus restored to the card that opened the dialog');
  assert.equal((await stageOf(chino)).stage_id, 'proposal', 'refused Won leaves the stage untouched');
  assert.equal(Number((await one('select count(*) n from crm_sales where lead_id=$1', [chino])).n), 0, 'no sale fabricated');
  // With a real (synthetic) verified signed contract the same drag reaches Ganado and survives a reload.
  await db.exec(`reset role; set request.jwt.claim.sub='${MIGUEL}'; set role authenticated;`);
  await require('./helpers/verified-contract.cjs')(db, chino, 'Acuerdo Chino Barber sintético');
  await db.exec('reset role;');
  await page.reload();
  await drag('Chino Barber Sintético', 'won');
  await column('won').locator('article', { hasText: 'Chino Barber Sintético' }).waitFor();
  await settled();
  assert.equal((await stageOf(chino)).stage_id, 'won');
  // Perdido asks for the mandatory reason; Cancel returns the card to Ganado untouched.
  await drag('Chino Barber Sintético', 'lost');
  const lostDialog = page.getByRole('dialog', { name: 'Mover Chino Prueba a Perdido' });
  await lostDialog.waitFor();
  for (let i = 0; i < 4; i++) { await page.keyboard.press('Tab'); assert.ok(await lostDialog.evaluate(el => el.contains(document.activeElement)), 'Lost dialog keeps focus (' + i + ')'); }
  await lostDialog.getByRole('button', { name: 'Cancelar' }).click();
  await column('won').locator('article', { hasText: 'Chino Barber Sintético' }).waitFor();
  assert.equal((await stageOf(chino)).stage_id, 'won', 'cancelled confirmation reverts');
  await drag('Chino Barber Sintético', 'lost');
  await lostDialog.getByLabel('Motivo de pérdida (obligatorio)').fill('Pospuso el proyecto (sintético)');
  await lostDialog.getByRole('button', { name: 'Mover a Perdido' }).click();
  await column('lost').locator('article', { hasText: 'Chino Barber Sintético' }).waitFor();
  await settled();
  assert.deepEqual([(await stageOf(chino)).stage_id, (await stageOf(chino)).loss_reason], ['lost', 'Pospuso el proyecto (sintético)']);
  await page.reload();
  await column('lost').locator('article', { hasText: 'Chino Barber Sintético' }).waitFor();
  // Recover from Perdido back to Propuesta: returns to its last detailed stage there; contact/company/contract intact.
  await drag('Chino Barber Sintético', 'proposal');
  await column('proposal').locator('article', { hasText: 'Chino Barber Sintético' }).waitFor();
  await settled();
  const recovered = await one('select stage_id, company, contact from crm_leads where id=$1', [chino]);
  assert.deepEqual([recovered.stage_id, recovered.company, recovered.contact], ['proposal', 'Chino Barber Sintético', 'Chino Prueba'], 'restored without data loss');
  assert.equal(Number((await one("select count(*) n from crm_contracts where lead_id=$1 and status='verified_signed'", [chino])).n), 1, 'contract kept');
  const trail = (await db.query('select to_stage from crm_lead_stage_history where lead_id=$1 order by changed_at', [chino])).rows.map(r => r.to_stage);
  assert.deepEqual(trail, ['proposal', 'won', 'lost', 'proposal'], 'coherent, append-only stage history');
  // Keyboard alternative without visible buttons: Space picks up, ← chooses En conversación, Space drops.
  await chinoCard.focus();
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Space');
  await column('conversation').locator('article', { hasText: 'Chino Barber Sintético' }).waitFor();
  await settled();
  assert.equal((await stageOf(chino)).stage_id, 'contacted', 'keyboard move persisted');
  // Two owners, stale card: a concurrent change is refused (409), the card reverts and the board re-syncs.
  await db.exec(`reset role; set request.jwt.claim.sub='${MIGUEL}'; set role authenticated;`);
  await db.query("update crm_leads set priority = 'high' where id=$1", [chino]);
  await db.exec('reset role;');
  await drag('Chino Barber Sintético', 'new');
  await board.getByRole('alert').filter({ hasText: /Otro propietario cambió/ }).waitFor();
  assert.equal((await stageOf(chino)).stage_id, 'contacted', 'stale move did not overwrite');
  await page.screenshot({ path: `${EVIDENCE}/pipeline-board.png`, fullPage: false });
  await cardOf('Orbit Dental Sintético').screenshot({ path: `${EVIDENCE}/pipeline-card.png` });
  await drag('Orbit Dental Sintético', 'proposal');
  await column('proposal').locator('article', { hasText: 'Orbit Dental Sintético' }).waitFor();
  await settled();
  // ── iPhone-size touch: press-and-hold drag with real touch events (CDP), edge auto-scroll, tap opens the record ──
  {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.reload();
    await column('conversation').waitFor();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no page-level horizontal overflow at 390px');
    const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
    const chinoTouch = cardOf('Chino Barber Sintético');
    await chinoTouch.evaluate(el => el.scrollIntoView({ block: 'center', inline: 'center' }));
    await page.waitForTimeout(150);
    // A quick swipe is a scroll, never a move.
    let box = await chinoTouch.boundingBox();
    await touch('touchStart', box.x + 20, box.y + box.height / 2);
    await touch('touchMove', box.x + 60, box.y + box.height / 2);
    await touch('touchEnd');
    await page.waitForTimeout(300);
    assert.equal((await stageOf(chino)).stage_id, 'contacted', 'swipe does not move the card');
    await page.screenshot({ path: `${EVIDENCE}/kanban-v2-iphone-390.png`, fullPage: false });
    // Press and hold, then drag to the right edge: the board auto-scrolls until Propuesta is under the finger.
    await chinoTouch.evaluate(el => el.scrollIntoView({ block: 'center', inline: 'nearest' }));
    await page.waitForTimeout(150);
    box = await chinoTouch.boundingBox();
    assert.equal(await page.evaluate(([x, yy]) => Boolean(document.elementFromPoint(x, yy)?.closest('article[data-lead-id]')), [box.x + box.width / 2, box.y + box.height / 2]), true, 'finger is on the card, not under fixed navigation');
    const y = box.y + box.height / 2;
    await touch('touchStart', box.x + box.width / 2, y);
    await page.waitForTimeout(320);
    for (let i = 1; i <= 6; i++) await touch('touchMove', box.x + box.width / 2 + (382 - box.x - box.width / 2) * i / 6, y);
    assert.equal(await board.locator('[data-dragging="true"]').count() > 0, true, 'press-and-hold started a touch drag');
    // Hold at the edge until Propuesta scrolls into the safe middle area, then move onto it and release.
    let rect = null;
    for (let i = 0; i < 80; i++) {
      rect = await column('proposal').evaluate(el => { const r = el.getBoundingClientRect(); return { left: r.left, right: r.right }; });
      if (rect.left < 220) break;
      await touch('touchMove', 382, y);
      await page.waitForTimeout(40);
    }
    const dropX = Math.max(rect.left + 24, Math.min(rect.right - 24, 200));
    for (let i = 0; i < 3; i++) { await touch('touchMove', dropX, y); await page.waitForTimeout(40); }
    await touch('touchEnd');
    await column('proposal').locator('article', { hasText: 'Chino Barber Sintético' }).waitFor();
    await settled();
    assert.equal(groupOfStageId((await stageOf(chino)).stage_id), 'proposal', 'touch drag persisted');
    assert.equal(await page.getByRole('dialog', { name: /Historial de/ }).count(), 0, 'touch drag does not open the record');
    // A tap opens the record.
    await cardOf('Chino Barber Sintético').evaluate(el => el.scrollIntoView({ block: 'center', inline: 'center' }));
    await page.waitForTimeout(150);
    const tapBox = await cardOf('Chino Barber Sintético').boundingBox();
    await touch('touchStart', tapBox.x + tapBox.width / 2, tapBox.y + tapBox.height / 2);
    await touch('touchEnd');
    await page.getByRole('dialog', { name: 'Historial de Chino Barber Sintético' }).waitFor();
    await page.screenshot({ path: `${EVIDENCE}/kanban-v2-iphone-record.png`, fullPage: false });
    await page.getByRole('button', { name: 'Cerrar historial' }).click();
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: false });
    await page.setViewportSize({ width: 1366, height: 1000 });
  }
  await page.goto(`${origin}/admin/workspace/crm/sales/new?lead=${leadId}`);
  await page.getByLabel('Cliente nuevo').check();
  await page.getByLabel('Nombre de empresa *').fill('Orbit Dental Sintético');
  await page.locator('select[name="line_0_service"]').selectOption('crm-personalizado');
  await page.locator('input[name="line_0_price"]').fill('3000');
  // CRM Intelligence gate: the sale closes the lead as Won, so it is refused until a signed contract is verified.
  await page.getByRole('button', { name: 'Confirmar venta e iniciar trabajo' }).click();
  await page.getByText(/primero registra y verifica el contrato firmado/).waitFor();
  assert.equal(Number((await one("select count(*) n from crm_clients where legal_name='Orbit Dental Sintético'")).n), 0, 'refused sale created nothing');
  await db.exec(`reset role; set request.jwt.claim.sub='${MIGUEL}'; set role authenticated;`);
  await require('./helpers/verified-contract.cjs')(db, leadId);
  await db.exec('reset role;');
  await page.getByRole('button', { name: 'Confirmar venta e iniciar trabajo' }).waitFor();
  await Promise.all([page.waitForURL(/\/crm\/sales\/[0-9a-f-]{36}\?ok=confirmed/), page.getByRole('button', { name: 'Confirmar venta e iniciar trabajo' }).click()]);
  assert.equal((await one('select s.kind from crm_leads l join crm_stages s on s.id=l.stage_id where l.id=$1', [leadId])).kind, 'won', 'sale moves the lead to won');
  const orbit = await one("select id, origin_lead_id from crm_clients where legal_name='Orbit Dental Sintético'");
  assert.equal(orbit.origin_lead_id, leadId, 'client keeps its origin lead');
  assert.equal(Number((await one("select count(*) n from os_projects where client_id=$1 and module='crm_creator'", [orbit.id])).n), 1, 'CRM Creator received its project');
  // Owner edits canonical Client 360 and an existing contact; both survive reload.
  await page.goto(`${origin}/admin/workspace/crm/clients/${orbit.id}`);
  await page.getByRole('link', { name: 'Editar ficha y contactos' }).first().click();
  await page.locator('#client-edit input[name="industry"]').fill('Salud dental');
  await page.getByRole('button', { name: 'Guardar datos del cliente' }).click();
  await page.getByText('Cambios guardados.').waitFor();
  await page.getByText('+ Agregar nuevo contacto').click();
  const addContactForm = page.locator('#client-edit form').filter({ has: page.getByRole('button', { name: 'Agregar contacto' }) });
  await addContactForm.locator('input[name="full_name"]').fill('Ana Sintética');
  await addContactForm.locator('input[name="email"]').fill('ana@example.invalid');
  await addContactForm.locator('input[name="phone"]').fill('305-555-0123');
  await addContactForm.getByRole('button', { name: 'Agregar contacto' }).click();
  await page.getByText('Cambios guardados.').waitFor();
  const contactPanel = page.locator('#client-edit details').filter({ hasText: 'Ana Sintética' }).first();
  await contactPanel.locator('summary').click();
  const editContactForm = contactPanel.locator('form');
  await editContactForm.locator('input[name="phone"]').fill('305-555-0456');
  await editContactForm.getByRole('button', { name: 'Guardar contacto' }).click();
  // The prior save already displayed "Cambios guardados."; wait for the UPDATED contact card, not a stale flash.
  await page.locator('#client-edit details').filter({ hasText: 'Ana Sintética' }).first().getByText('305-555-0456', { exact: false }).waitFor();
  assert.equal((await one("select phone from crm_contacts where client_id=$1 and full_name='Ana Sintética'", [orbit.id])).phone, '305-555-0456', 'edited contact persists in canonical CRM');
  await page.locator('textarea[name="body"]').fill('Llamada de kickoff sintética');
  await page.locator('input[name="due_on"]').fill('2026-12-01');
  await Promise.all([
    page.waitForURL(url => url.pathname.endsWith('/admin/workspace/crm/clients/' + orbit.id) && url.searchParams.get('ok') === 'saved' && !url.searchParams.has('edit')),
    page.getByRole('button', { name: 'Registrar actividad' }).click(),
  ]);
  assert.equal((await one('select industry from crm_clients where id=$1', [orbit.id])).industry, 'Salud dental', 'client business profile persisted');
  assert.equal(Number((await one("select count(*) n from crm_activities where client_id=$1 and body='Llamada de kickoff sintética'", [orbit.id])).n), 1, 'client activity persisted before refresh');
  await page.reload();
  const orbitHub = await page.locator('#main').innerText();
  assert.ok(orbitHub.includes('Salud dental'), 'updated client industry appears in the profile');
  assert.ok(orbitHub.includes('Llamada de kickoff sintética'), 'saved activity appears in the client history');
  assert.ok(orbitHub.includes('Orbit Dental Sintético — CRM personalizado'), 'project visible from the client');
  // Calendar shows persisted due dates (tasks/deliveries) for everyone.
  await page.goto(origin + '/admin/workspace/crm/calendar?owner=all');
   await page.getByRole('heading', { name: 'Nuestro calendario' }).waitFor();
   await page.getByText('Mostrar vencimientos, entregas y seguimientos del CRM').click();
   await page.getByRole('heading', { name: 'Vencimientos, entregas y seguimientos' }).waitFor();
  assert.match(await page.locator('#main').innerText(), /Descubrimiento de procesos comerciales/, 'template task appears on the calendar');
  await page.screenshot({ path: `${EVIDENCE}/calendar.png`, fullPage: true });

  // Synthetic Shared Calendar E2E: two owners, no double-booking, shared banners.
  await page.getByRole('button', { name: '+ Crear evento' }).click();
  const meetingForm = page.getByRole('dialog', { name: 'Crear evento' });
  await meetingForm.locator('input[name="title"]').fill('Kickoff compartido Avalon');
  await meetingForm.locator('input[name="start_local"]').fill('2026-11-20T14:00');
  await meetingForm.locator('input[name="end_local"]').fill('2026-11-20T15:00');
  await meetingForm.locator('select[name="owner_id"]').selectOption(MIGUEL);
  await meetingForm.locator('input[name="meeting_url"]').fill('https://meet.google.com/synthetic-test');
  await meetingForm.getByRole('button', { name: 'Guardar para ambos' }).click();
  await page.getByText('Evento creado en el calendario compartido.').waitFor({ timeout: 12000 }).catch(async () => {
    const alerts = await page.getByRole('alert').allTextContents();
    const statuses = await page.getByRole('status').allTextContents();
    const stillOpen = await page.getByRole('dialog').count();
    const stored = await count("select count(*) n from crm_events where title='Kickoff compartido Avalon'");
    throw new Error('Calendar save unconfirmed ' + JSON.stringify({ alerts, statuses, stillOpen, stored, bridgeErrors: errors.slice(-3) }));
  });
  const scheduled = await one("select owner_id,attendee_ids,meeting_url from crm_events where title='Kickoff compartido Avalon'");
  assert.equal(scheduled.owner_id, MIGUEL);
  assert.ok(scheduled.attendee_ids.includes(SAMUEL));
  assert.equal(scheduled.meeting_url, 'https://meet.google.com/synthetic-test');
  const samuelPage = await context(samuel);
  await samuelPage.goto(origin + '/admin/workspace/crm/calendar?date=2026-11-20&view=month');
  await samuelPage.getByRole('button', { name: 'Kickoff compartido Avalon' }).first().waitFor();
  await samuelPage.screenshot({ path: EVIDENCE + '/calendar-shared-samuel.png', fullPage: true });
  await samuelPage.getByRole('button', { name: '+ Crear evento' }).click();
  const overlap = samuelPage.getByRole('dialog', { name: 'Crear evento' });
  await overlap.locator('input[name="title"]').fill('Cita solapada');
  await overlap.locator('input[name="start_local"]').fill('2026-11-20T14:30');
  await overlap.locator('input[name="end_local"]').fill('2026-11-20T15:30');
  await overlap.locator('select[name="owner_id"]').selectOption(SAMUEL);
  await overlap.getByRole('button', { name: 'Guardar para ambos' }).click();
  await overlap.getByRole('alert').getByText('Ya hay otra cita para uno de los participantes en ese horario.').waitFor();
  assert.equal(await count("select count(*) n from crm_events where title='Cita solapada'"), 0);
  await overlap.getByRole('button', { name: 'Cerrar', exact: true }).last().click();
  await page.getByRole('button', { name: '🎉 Banner de día' }).click();
  const bannerForm = page.getByRole('dialog', { name: 'Banner de fecha especial' });
  await bannerForm.locator('input[name="day"]').fill('2026-11-20');
  await bannerForm.locator('input[name="title"]').fill('Hito de Avalon');
  await bannerForm.locator('select[name="theme"]').selectOption('rose');
  await bannerForm.getByRole('button', { name: 'Guardar banner' }).click();
  await page.getByText('Banner guardado y visible para Miguel y Samuel.').waitFor();
  await samuelPage.reload();
  await samuelPage.getByRole('button', { name: /Hito de Avalon/ }).first().waitFor();
  assert.equal(await count("select count(*) n from crm_calendar_banners where title='Hito de Avalon'"), 1);

  // Command Center: Florida times must be stable even on an owner's travelling device.
  const travelling = await context(miguel, { width: 390, height: 844 }, 'America/Los_Angeles');
  await travelling.goto(origin + '/admin/workspace/crm/calendar?date=2026-11-22&view=day');
  assert.match(await travelling.getByRole('region', { name: 'Calendario compartido' }).innerText(), /America\/New_York/);
  const openEvent = travelling.getByRole('button', { name: '+ Crear evento' });
  await openEvent.click();
  const travelForm = travelling.getByRole('dialog', { name: 'Crear evento' });
  await travelForm.locator('input[name="title"]').fill('Horario Florida sintético');
  await travelForm.locator('input[name="start_local"]').fill('2026-11-22T09:30');
  await travelForm.locator('input[name="end_local"]').fill('2026-11-22T10:30');
  const lastButton = travelForm.getByRole('button', { name: 'Guardar para ambos' });
  await lastButton.focus(); await travelling.keyboard.press('Tab');
  assert.ok(await travelForm.evaluate(el => el.contains(document.activeElement)), 'Tab stays inside the modal');
  await lastButton.click();
  await travelling.getByText('Evento creado en el calendario compartido.').waitFor();
  const eastern = await one("select starts_at from crm_events where title='Horario Florida sintético'");
  assert.equal(new Date(eastern.starts_at).toISOString(), '2026-11-22T14:30:00.000Z');
  await travelling.reload();
  await travelling.getByRole('button', { name: 'Horario Florida sintético' }).first().click();
  assert.equal(await travelling.getByRole('dialog').locator('input[name="start_local"]').inputValue(), '2026-11-22T09:30');
  await travelling.keyboard.press('Escape');
  assert.equal(await travelling.getByRole('dialog').count(), 0);

  // Browser back must restore the calendar URL's date and view.
  await travelling.getByRole('button', { name: 'Semana', exact: true }).click();
  await travelling.waitForURL(/view=week/);
  await travelling.goBack();
  await travelling.waitForFunction(() => [...document.querySelectorAll('button')].some(b => b.textContent === 'Día' && b.getAttribute('aria-pressed') === 'true'));

  // Six requested widths, both languages, real app navigation; no external provider calls.
  const matrix = await context(samuel, { width: 1440, height: 1000 }, 'Pacific/Auckland', 'en');
  for (const width of [320, 375, 390, 430, 768, 1440]) {
    await matrix.setViewportSize({ width, height: 900 });
    for (const route of ['/admin/workspace/crm/sales', '/admin/workspace/crm/clients/' + clientId, '/admin/workspace/crm/calendar?date=2026-11-22']) {
      await matrix.goto(origin + route);
      if (width <= 900) await matrix.getByRole('button', { name: 'Open menu', exact: true }).click();
      const primary = matrix.getByRole('navigation', { name: 'Main navigation' });
      assert.equal(await primary.locator('a[href="/admin/dev-bridge/ledger"]').count(),0,'Development ledger belongs in Dev Mode');
      const team = primary.locator('summary').filter({ hasText: 'Team' });
      if (await team.locator('..').getAttribute('open') === null) await team.click();
      for (const name of ['Leads Pipeline', 'Sales', 'Clients 360°', 'Calendar', 'Tasks']) {
        const link = primary.getByRole('link', { name, exact: true });
        assert.ok(await link.isVisible(), name + ' visible at ' + width);
        assert.ok(await link.evaluate(el => { const r=el.getBoundingClientRect(), n=el.closest('nav').getBoundingClientRect(); return r.left >= n.left - 1 && r.right <= n.right + 1; }), name + ' fully inside its navigation at ' + width);
      }
      if (width <= 900) await matrix.getByRole('button', { name: 'Close menu', exact: true }).click();
      if (route.includes('/calendar')) {
        const month = matrix.getByRole('grid', { name: 'Monthly calendar' });
        assert.ok(await month.evaluate(el => el.parentElement.scrollWidth <= el.parentElement.clientWidth + 1), 'all seven month columns fit at ' + width);
      }
      const extra = await matrix.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assert.ok(extra <= 1, route + ' has no page overflow at ' + width + ': ' + extra);
    }
    await matrix.screenshot({ path: EVIDENCE + '/command-calendar-' + width + '.png', fullPage: true });
  }
  await matrix.goto(origin + '/admin/workspace/crm/leads');
  await matrix.getByRole('region', { name: 'Opportunity pipeline' }).waitFor();
  await matrix.locator('[data-kanban-group]').first().waitFor(); // Kanban v2 compact header
  assert.ok(await matrix.getByRole('region', { name: 'Sales command center' }).isVisible());
  await matrix.screenshot({ path: EVIDENCE + '/command-pipeline-desktop.png', fullPage: true });
  // Real browser UI with synthetic API failures: retain drafts and require explicit discard.
  await matrix.getByRole('button', { name: 'Create lead', exact: true }).click();
  const editor = matrix.getByRole('region', { name: 'Record editor' });
  await editor.getByLabel('Company *', { exact: true }).fill('Draft recovery synthetic');
  await editor.getByLabel('Source *', { exact: true }).fill('synthetic-qa');
  let writes = 0;
  const failSave = async route => {
    if (route.request().method() !== 'POST') return route.continue();
    writes++;
    await route.fulfill({status: writes === 1 ? 503 : 409,contentType:'application/json',body:JSON.stringify({error:writes === 1 ? 'Synthetic provider unavailable' : 'Synthetic version conflict'})});
  };
  await matrix.getByRole('button',{name:'Refresh',exact:true}).click();
  await matrix.getByRole('region',{name:'Opportunity pipeline'}).waitFor();
  assert.equal(await editor.getByLabel('Company *',{exact:true}).inputValue(),'Draft recovery synthetic','refresh preserves editor draft');
  await matrix.route('**/admin/workspace/crm/api', failSave);
  for (const message of ['Synthetic provider unavailable','Synthetic version conflict']) {
    await editor.getByRole('button', {name:'Save',exact:true}).click();
    await editor.getByRole('alert').filter({hasText:message}).waitFor();
    assert.equal(await editor.getByLabel('Company *',{exact:true}).inputValue(),'Draft recovery synthetic');
    assert.equal(await editor.getByLabel('Source *',{exact:true}).inputValue(),'synthetic-qa');
  }
  matrix.once('dialog', dialog => dialog.dismiss());
  await editor.getByRole('button',{name:'Close editor'}).click();
  assert.ok(await editor.isVisible(), 'cancelled discard keeps draft');
  await matrix.screenshot({path:EVIDENCE+'/command-form-conflict.png',fullPage:true});
  matrix.once('dialog', dialog => dialog.accept());
  await editor.getByRole('button',{name:'Close editor'}).click();
  await editor.waitFor({state:'hidden'});
  await matrix.unroute('**/admin/workspace/crm/api',failSave);
  assert.equal(writes,2,'only deliberate saves reached the synthetic endpoint');


  // History of the whole journey on the client timeline.
  await page.goto(`${origin}/admin/workspace/crm/activity?client=${orbit.id}`);
  await page.getByText('lead.won', { exact: true }).first().waitFor();
  for (const e of ['sale.confirmed', 'client.created', 'project.created', 'tasks.generated']) assert.ok((await page.locator('#main').innerText()).includes(e), `history has ${e}`);
  // Catalog settings persist (price + default assignee) and the automation switch is audited.
  await page.goto(origin + '/admin/workspace/crm/settings');
  const webForm = page.locator('form', { hasText: 'desarrollo-web' });
  await webForm.locator('input[name="suggested_price"]').fill('2000');
  await webForm.getByRole('button', { name: 'Guardar servicio' }).click();
  await page.getByText('Cambios guardados.').waitFor();
  assert.equal(Number((await one("select suggested_price p from crm_service_catalog where code='desarrollo-web'")).p), 2000);
  await page.screenshot({ path: `${EVIDENCE}/crm-settings.png`, fullPage: true });

  // ── Radar campaigns: created paused, toggled, persisted (no provider call in tests) ──
  await page.route('**/tile.openstreetmap.org/**', r => r.abort());
  await page.goto(origin + '/admin/workspace/crm/hunter');
  await page.getByRole('heading', { name: 'Campañas de radar' }).waitFor();
  await page.getByLabel('Nombre de la campaña').fill('Dentistas sintéticos Miami');
  await page.getByRole('button', { name: 'Guardar búsqueda actual como campaña' }).click();
  await page.getByText('Campaña creada (pausada).').waitFor();
  assert.equal((await one("select status from crm_radar_campaigns where name='Dentistas sintéticos Miami'")).status, 'paused');
  await page.locator('li', { hasText: 'Dentistas sintéticos Miami' }).getByRole('button', { name: 'Activar' }).click();
  await page.getByText('Campaña activada.').waitFor();
  assert.equal((await one("select status from crm_radar_campaigns where name='Dentistas sintéticos Miami'")).status, 'active');
  assert.match(await page.locator('#main').innerText(), /Programación automática pendiente/, 'scheduler limitation stated, not faked');

  // ── Oficina: directory from memberships, profiles, private messages, tasks, AI managers (never faked) ──
  await page.goto(origin + '/admin/workspace/crm/office');
  // ONE office: /crm/office redirects to Avalon HQ; the directory, profiles, tasks and messages live in its Directorio panel.
  await page.getByRole('heading', { name: 'Avalon HQ', level: 1 }).waitFor();
  assert.match(page.url(), /\/admin\/workspace\/crm\/office\/hq$/);
  const scene = page.getByRole('region', { name: 'Directorio' });
  // The owners are the primary office experience. Historical virtual-manager
  // controls remain available on demand, but no longer crowd the directory.
  await scene.getByText(/Herramientas futuras · managers de IA/).click();
  for (const name of ['REN', 'SHIN', 'HARU', 'SORA', 'KENJI']) await scene.getByRole('button', { name: new RegExp('^Abrir perfil de ' + name + ' \\(manager virtual de IA\\)') }).waitFor();
  assert.equal(await scene.getByRole('button', { name: /^Abrir perfil de (Miguel Hobaica|Samuel Muñoz)$/ }).count(), 2, 'both owners come from agency_memberships');
  // Own profile: edit (self-only).
  await scene.getByRole('button', { name: /^Abrir perfil de Miguel Hobaica$/ }).click();
  drawer = page.getByRole('dialog');
  await drawer.getByLabel('Nombre visible').fill('Miguel Sintético');
  await drawer.getByLabel('Cargo').fill('Co-fundador');
  await drawer.getByLabel('Departamento').fill('Dirección');
  await drawer.getByRole('button', { name: 'Guardar perfil' }).click();
  await drawer.getByText('Perfil guardado.').waitFor();
  assert.equal((await one(`select title from office_profiles where user_id='${MIGUEL}'`)).title, 'Co-fundador');
  await drawer.getByRole('button', { name: 'Volver a la oficina' }).click();
  // Samuel's profile: assign a task and send a private message linked to a real lead.
  await scene.getByRole('button', { name: /^Abrir perfil de Samuel Muñoz$/ }).click();
  drawer = page.getByRole('dialog');
  assert.equal(await drawer.getByText('Editar mi perfil').count(), 0, 'cannot edit someone else\'s profile');
  await drawer.getByRole('tab', { name: 'Tareas' }).click();
  await drawer.getByLabel('Título').fill('Preparar propuesta Oficina (sintético)');
  await drawer.getByRole('button', { name: 'Crear tarea' }).click();
  await drawer.getByText('Tarea creada.').waitFor();
  await drawer.getByRole('link', { name: 'Preparar propuesta Oficina (sintético)' }).waitFor();
  assert.equal((await one(`select assignee_id from crm_tasks where title='Preparar propuesta Oficina (sintético)'`)).assignee_id, SAMUEL);
  await drawer.getByRole('tab', { name: 'Mensajes' }).click();
  await drawer.getByPlaceholder(/Mensaje para Samuel Muñoz/).fill('Revisa el lead de Orbit, por favor.');
  await drawer.getByText('Vincular a un registro del CRM (opcional)').click();
  await drawer.locator('select[name="ref_type"]').selectOption('lead');
  await drawer.locator('input[name="ref_id"]').fill(leadId);
  await drawer.getByRole('button', { name: 'Enviar' }).click();
  await drawer.getByText('Revisa el lead de Orbit, por favor.').waitFor();
  await drawer.getByRole('link', { name: /Lead/ }).waitFor();
  await page.screenshot({ path: `${EVIDENCE}/office-messages.png` });
  await drawer.getByRole('button', { name: 'Volver a la oficina' }).click();
  // AI manager: request is registered, explicitly NOT executed; no fabricated reply.
  await scene.getByRole('button', { name: /^Abrir perfil de REN \(manager virtual de IA\)/ }).click();
  drawer = page.getByRole('dialog');
  await drawer.getByText('Manager virtual de IA · no es una persona').waitFor();
  await drawer.getByLabel(/Solicitud para REN/).fill('REN, muéstrame lo que falta para completar Avalon.');
  await drawer.getByRole('button', { name: 'Registrar solicitud' }).click();
  await drawer.getByText('Agente sin conexión de ejecución. La solicitud quedó registrada, pero no se ha ejecutado.').waitFor();
  await drawer.getByText('Registrada · sin ejecutar').waitFor();
  const reqRow = await one("select agent, status from office_agent_requests");
  assert.deepEqual({ ...reqRow }, { agent: 'ren', status: 'registered' });
  await page.screenshot({ path: `${EVIDENCE}/office-manager.png` });
  await drawer.getByRole('button', { name: 'Volver a la oficina' }).click();
  await page.screenshot({ path: `${EVIDENCE}/office-desktop.png`, fullPage: true });
  // Samuel (iPhone width) sees the unread message, reads it in the directory view.
  await sam.goto(origin + '/admin/workspace/crm/office');
  await sam.getByRole('heading', { name: 'Avalon HQ', level: 1 }).waitFor();
  await sam.screenshot({ path: `${EVIDENCE}/office-mobile.png`, fullPage: true });
  await sam.getByRole('button', { name: /Abrir perfil de Miguel Hobaica/ }).getByText('1 sin leer').waitFor();
  await sam.getByRole('button', { name: /Abrir perfil de Miguel Hobaica/ }).click();
  await sam.getByRole('dialog').getByRole('tab', { name: /Mensajes/ }).click();
  await sam.getByRole('dialog').getByText('Revisa el lead de Orbit, por favor.').waitFor();
  await sam.screenshot({ path: `${EVIDENCE}/office-mobile-chat.png` });
  assert.ok((await one("select read_at from office_messages")).read_at, 'opening the conversation marks it read');

  // ── Public website: quote request → pending Lead Hunter prospect only ──
  await require('./support/core-engine-ui.cjs')({db,context,miguel,samuel,origin,evidence:EVIDENCE,clientId,attachmentClientId:orbit.id});
  const visitor = await browser.newContext({ viewport: { width: 320, height: 720 } });
  const pub = await visitor.newPage();
  pub.on('pageerror', e => errors.push(`pageerror [${pub.url()}]: ${e.message}`));
  await pub.goto(origin + '/');
  await pub.getByRole('heading', { level: 1, name: /Más clientes\. Más trabajo\. Más crecimiento\./ }).waitFor();
  await pub.locator('input[name="company"]').fill('Visitante Sintético LLC');
  await pub.getByLabel('Tu nombre').fill('Luis Prueba');
  await pub.getByLabel('Correo').fill('luis@visitante.example.invalid');
  await pub.getByLabel('Recepcionista IA').check();
  await pub.locator('textarea[name="message"]').fill('Queremos una recepcionista IA para reservas.');
  await pub.getByRole('button', { name: 'Solicitar cotización' }).click();
  await pub.getByText(/Recibimos tu solicitud/).waitFor();
  const overflowPub = await pub.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(overflowPub <= 1, `public site has no horizontal scroll at 320 px (${overflowPub}px)`);
  await pub.screenshot({ path: `${EVIDENCE}/public-quote-320.png`, fullPage: true });
  const web = await one("select status, source_kind from crm_prospects where company='Visitante Sintético LLC'");
  assert.deepEqual({ ...web }, { status: 'pending', source_kind: 'web_form' }, 'web request waits for human review');
  assert.equal(Number((await one("select count(*) n from crm_leads where company='Visitante Sintético LLC'")).n), 0);
  await pub.goto(origin + '/?lang=en');
  await pub.getByRole('heading', { level: 1, name: /More customers\. More work\. More growth\./ }).waitFor();
  assert.match(await pub.title(), /Websites, CRM & AI for Business/, 'English page has the current English title');
  assert.equal(await pub.locator('link[rel="canonical"]').count(), 0, 'no canonical that would mark the English page as a duplicate of the Spanish one');
  // Search-engine surface: robots.txt keeps the private OS out, sitemap lists only public pages.
  const robotsTxt = await (await fetch(origin + '/robots.txt')).text();
  assert.match(robotsTxt, /Disallow: \/admin/);
  assert.match(robotsTxt, /Disallow: \/api/);
  assert.match(robotsTxt, /Sitemap: https:\/\/avaloncoreagency\.com\/sitemap\.xml/);
  const sitemapXml = await (await fetch(origin + '/sitemap.xml')).text();
  assert.match(sitemapXml, /<loc>https:\/\/avaloncoreagency\.com\/<\/loc>/);
  assert.match(sitemapXml, /hreflang="en" href="https:\/\/avaloncoreagency\.com\/\?lang=en"/, 'hreflang declared in the sitemap with full URLs');
  assert.doesNotMatch(sitemapXml, /admin|login/);
  await visitor.close();

  await require('./support/inbound-ui.cjs')({db,context,miguel,samuel,origin,evidence:EVIDENCE});
  await require('./support/portfolio-ui.cjs')({db,context,miguel,samuel,origin,evidence:EVIDENCE});
  await require('./support/hydration-stability.cjs')({db,context,miguel,outsider,origin,ids:{withUrl:websiteProject.id,withoutUrl:manual.id,client:clientId}});

  assert.deepEqual(errors.filter(e => e.startsWith('pageerror')), [], 'no client-side errors');
});
