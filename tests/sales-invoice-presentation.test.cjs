'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const base = 'src/app/admin/workspace/crm/sales/[id]/invoices/[invoiceId]/';
function load(file, mocks = {}) {
  const m = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  new Function('require', 'module', 'exports', code)(name => {
    if (name in mocks) return mocks[name];
    if (name.endsWith('.css')) return { default: new Proxy({}, { get: (_, key) => String(key) }) };
    return require(name);
  }, m, m.exports);
  return m.exports;
}
const invoice = load('src/lib/sales/invoice.ts', { '@/lib/quotes/pdf': { textWidth: () => 0 } });
const doc = {
  number: 'QA-INVOICE-ONLY', issuedOn: '2026-12-03', dueOn: null, currency: 'USD',
  amount: '1975.50', status: 'issued', voidReason: '', saleNumber: 'QA-SALE', quoteRef: null,
  issuer: { name: 'Avalon Core Agency', email: '', phone: '' },
  client: { legalName: 'Synthetic company', tradeName: '', contactName: '', contactEmail: '', location: '', country: '' },
  lines: [{ description: 'Synthetic implementation service', quantity: '3', unitPrice: '658.50', total: '1975.50' }],
  saleSubtotal: '1975.50', saleDiscount: '0', saleTax: '0', saleTaxRate: '0', saleTotal: '1975.50',
  payments: [], acceptedMethods: [], agreedMethod: null, seller: 'Synthetic owner', closing: { model: 'fixed', pct: null, basis: null },
};
test('real invoice markup preserves all line values, localized labels and accessible table headers', async () => {
  const css = fs.readFileSync(base + 'invoice.module.css', 'utf8');
  assert.match(css, /@media screen and \(max-width: 640px\)/);
  assert.match(css, /\.lines tbody tr\s*\{\s*display: grid;/);
  assert.match(css, /\.lineLabel \{ display: none; \}/);
  assert.doesNotMatch(css, /\.lines[^{}]*:nth-child\([23]\)[^{}]*\{[^{}]*display:\s*none/);
  for (const lang of ['es', 'en']) {
    const page = load(base + 'page.tsx', {
      'next/link': { default: ({ children, ...props }) => React.createElement('a', props, children) },
      'next/navigation': { notFound: () => { throw Error('Unexpected notFound'); } },
      '@/lib/auth/session': { requireOwner: async () => ({ supabase: {} }) },
      '@/lib/i18n-server': { getLang: async () => lang },
      '@/lib/sales/invoice-server': { loadInvoiceDoc: async () => ({ ok: true, doc, clientId: 'client-qa' }) },
      '@/lib/sales/invoice': invoice,
      '@/components/sales/print-button': { PrintButton: ({ label }) => React.createElement('button', null, label) },
    }).default;
    const html = renderToStaticMarkup(await page({ params: Promise.resolve({ id: 'sale-qa', invoiceId: 'invoice-qa' }), searchParams: Promise.resolve({}) }));
    const table = html.match(/<table[^>]*data-invoice-lines[^>]*>[\s\S]*?<\/table>/)[0];
    assert.equal((table.match(/role="columnheader"/g) || []).length, 4);
    assert.equal((table.match(/role="cell"/g) || []).length, 4);
    assert.match(table, /Synthetic implementation service/);
    assert.match(table, /<\/span>3<\/td>/);
    assert.match(table, /658\.50/);
    assert.match(table, /1,975\.50/);
    assert.equal((table.match(/class="lineLabel" aria-hidden="true"/g) || []).length, 3);
    for (const label of lang === 'es' ? ['Cant.', 'Precio unit.', 'Importe'] : ['Qty', 'Unit price', 'Amount']) assert.ok(table.includes(label));
  }
});
test('print intent consumes only its fragment and keeps the browser history state', () => {
  const saved = global.window;
  const state = { retained: true };
  const calls = [];
  const location = { pathname: '/invoice', search: '?ok=invoiced', hash: '#print' };
  global.window = { location, history: { state, replaceState: (...args) => { calls.push(args); location.hash = ''; } }, print: () => calls.push('print') };
  try {
    const { PrintButton } = load('src/components/sales/print-button.tsx', { react: { useEffect: fn => fn() } });
    const button = PrintButton({ label: 'Print' });
    assert.deepEqual(calls, [[state, '', '/invoice?ok=invoiced'], 'print']);
    PrintButton({ label: 'Print' });
    assert.equal(calls.length, 2, 'a consumed intent does not print again');
    button.props.onClick();
    assert.equal(calls[2], 'print');
  } finally { if (saved === undefined) delete global.window; else global.window = saved; }
});
