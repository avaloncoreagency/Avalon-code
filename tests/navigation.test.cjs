// Navigation integrity: the HUD always opens the real CRM and its modules; no ghost placeholders.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const src = walk('src').filter(f => /\.(ts|tsx)$/.test(f));
const read = f => fs.readFileSync(f, 'utf8');

test('no screen presents the CRM as "in development by Samuel" or points at PR #6', () => {
  for (const file of src) {
    const body = read(file);
    assert.doesNotMatch(body, /desarrollo por Samuel|development by Samuel|En desarrollo · Samuel|CRM \(Samuel\)/i, file);
    assert.doesNotMatch(body, /PR #6|20261102040501_crm_core/, file);
  }
});

test('the CRM has a real static route and the dynamic module segment never renders a placeholder', () => {
  assert.ok(fs.existsSync('src/app/admin/workspace/crm/page.tsx'), 'static CRM route');
  const crm = read('src/app/admin/workspace/crm/page.tsx');
  assert.match(crm, /redirect\("\/admin\/workspace\/crm\/leads"\)/);
  assert.match(read("src/app/admin/workspace/crm/[section]/page.tsx"), /LeadWorkbench/);
  assert.match(read("src/components/crm/lead-workbench.tsx"), /requireOwner\(\)/);
  const dynamic = read('src/app/admin/workspace/[module]/page.tsx');
  assert.doesNotMatch(dynamic, /<Empty|<Panel|en desarrollo/i, 'fallback only redirects or 404s');
  assert.match(dynamic, /requireOwner\(\)/);
  assert.match(dynamic, /redirect\(item\.href\)/);
  assert.match(dynamic, /notFound\(\)/);
});

test('every HUD module card points at an existing static route', () => {
  const modules = read('src/components/suite/modules.ts');
  const hrefs = [...modules.matchAll(/href: "([^"]+)"/g)].map(m => m[1]);
  assert.equal(hrefs.length, 6);
  assert.equal(hrefs.filter(h => h === "/admin/workspace/ai-communications").length, 1, "Communication Hub is the only top-level communications module");
  assert.equal(hrefs.filter(h => h === "/admin/workspace/ai-receptionist" || h === "/admin/workspace/ai-chatbots").length, 0, "sub-products stay inside hub");
  for (const href of hrefs) assert.ok(fs.existsSync(path.join('src/app', href, 'page.tsx')), `${href} has a page`);
  assert.doesNotMatch(read('src/components/suite/module-cards.tsx'), /Samuel|external/);
});

test('CRM primary order and secondary access exist as real pages', () => {
  const domain = read('src/lib/crm/domain.ts');
  const nav = domain.slice(domain.indexOf('export const crmNavigation'));
  const order = ['leads', 'sales', 'clients'].map(slug => nav.indexOf(`slug: "${slug}"`));
  assert.ok(order.every((x, i) => x >= 0 && (i === 0 || x > order[i - 1])), 'Leads Pipeline → Ventas → Clientes 360');
  assert.equal((nav.match(/slug: "/g) || []).length, 3, 'three daily CRM sections including Sales');
  assert.ok(nav.includes('slug: "sales", label: "Ventas", href: "/admin/workspace/crm/sales"'));
  const tools = read('src/components/suite/workspace-navigation.tsx');
  for (const p of ['hunter', 'desk', 'calendar', 'tasks', 'kpis']) assert.ok(tools.includes('`${crm}/' + p + '`'), `${p} remains available in the workspace menu`);
  for (const p of ['sales', 'sales/new', 'clients', 'notifications', 'activity', 'settings', 'calendar', 'tasks']) {
    const file = `src/app/admin/workspace/crm/${p}/page.tsx`;
    assert.ok(fs.existsSync(file), file);
    assert.match(read(file), /requireOwner\(\)/, `${file} verifies the owner server-side`);
  }
  assert.match(read('src/components/suite/suite.tsx'), /<WorkspaceNavigation /);
  for (const file of src) assert.doesNotMatch(read(file), /\b(?:CrmNavigation|CrmTools|OpsLinks)\b/, file);
});

test('dashboard and settings report CRM state from real tables, not owner names', () => {
  const dash = read('src/app/admin/dashboard/page.tsx');
  assert.match(dash, /crm_sales_metrics/);
  assert.match(dash, /href="\/admin\/workspace\/crm\/sales\/new"/);
  assert.doesNotMatch(dash, /Google OAuth/);
  const settings = read('src/app/admin/settings/page.tsx');
  for (const m of ['20261102085430_crm_core.sql', '20261102170000_avalon_sales_core.sql', '20261102180000_crm_pipeline_13.sql']) assert.ok(settings.includes(m), m);
});

test('engineering tools enter through Settings and Dev Bridge stays out of the primary menu', () => {
  assert.doesNotMatch(read('src/components/suite/suite.tsx'), /href:\s*["']\/admin\/dev-bridge/);
  assert.doesNotMatch(read('src/components/suite/workspace-navigation.tsx'), /item\("\/admin\/dev-bridge/);
  const settings = read('src/app/admin/settings/page.tsx');
  assert.ok(settings.indexOf('id="developer-mode"') < settings.indexOf('id="status"'));
  assert.match(read('src/app/admin/dev-bridge/page.tsx'), /<DevModeFrame>/);
  assert.match(read('src/app/admin/dev-bridge/ledger/page.tsx'), /<DevModeFrame>/);
});
