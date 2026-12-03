// Employee management through the real actions, with an isolated session/database boundary. No Auth admin or mail.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const load = require('../scripts/creative-bridge/continuity-loader.cjs');

const OWNER = '00000000-0000-4000-8000-0000000000a1';
const EMPLOYEE = '00000000-0000-4000-8000-0000000000c3';
const STAMP = '2026-11-30T15:00:00.000Z';
const original = () => ({ user_id: EMPLOYEE, active: true, can_create_casefiles: true, can_message: true,
  can_create_events: true, commercial_permissions: ['sales_history', 'commission_history'], job_title: 'seller', updated_at: STAMP });
function form(values = {}) {
  const f = new FormData();
  for (const [key, value] of Object.entries({ employee_id: EMPLOYEE, expected_updated_at: STAMP,
    display_name: 'Ana QA', job_title: 'seller', active: 'yes', confirm_remove_access: 'yes', confirm_remove_team: 'ELIMINAR', ...values }))
    f.set(key, value);
  return f;
}

function actions(options = {}) {
  const reads = [], writes = [], refreshed = [];
  let record = options.record === null ? null : { ...original(), ...options.record }, checks = 0;
  const db = {
    async rpc(name) {
      assert.equal(name, 'office_directory'); reads.push({ rpc: name });
      return { data: options.directory ?? [{ user_id: EMPLOYEE, role: 'operator' }], error: options.directoryError ?? null };
    },
    from(table) {
      assert.ok(['staff_portal_access', 'staff_contacts'].includes(table), `Unexpected write/read of ${table}`);
      let op = 'select', values, filters = [];
      const result = async () => {
        if (op === 'select') { reads.push({ table, filters }); return { data: record && { ...record }, error: options.readError ?? null }; }
        writes.push({ table, op, values, filters });
        if (table === 'staff_contacts') return { data: null, error: options.contactError ?? null };
        if (options.writeError) return { data: null, error: options.writeError };
        if (options.concurrentChange) return { data: null, error: null };
        if (op === 'update') assert.ok(filters.some(([key, value]) => key === 'updated_at' && value === record.updated_at), 'update is conditional on the reviewed record');
        record = { ...record, ...values };
        return { data: { user_id: EMPLOYEE, updated_at: record.updated_at }, error: null };
      };
      const query = {
        select() { return this; }, eq(key, value) { filters.push([key, value]); return this; },
        update(data) { op = 'update'; values = data; return this; }, insert(data) { op = 'insert'; values = data; return this; },
        upsert(data) { op = 'upsert'; values = data; return this; }, maybeSingle: result,
        then(resolve, reject) { return result().then(resolve, reject); },
      };
      return query;
    },
  };
  const deps = {
    '@/lib/staff/commercial-permissions': load('src/lib/staff/commercial-permissions.ts'),
    '@/lib/auth/staff-roles': load('src/lib/auth/staff-roles.ts'),
    '@/lib/staff/work': {}, '@/lib/staff/seller': {}, 'node:crypto': require('node:crypto'),
    '@/lib/auth/policy': { getAppOrigin: () => { throw Error('Unexpected invitation'); } },
    'next/navigation': { redirect: url => { throw Object.assign(Error('REDIRECT'), { url }); } },
    'next/cache': { revalidatePath: path => refreshed.push(path) },
    '@/lib/auth/session': { requireOwner: async () => {
      checks++;
      if (options.authorized === false) throw Object.assign(Error('AUTH_REQUIRED'), { auth: true });
      return { supabase: db, userId: OWNER };
    } },
  };
  const js = ts.transpileModule(fs.readFileSync('src/app/admin/staff/actions.ts', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const mod = { exports: {} };
  new Function('require', 'module', 'exports', js)(name => {
    assert.ok(Object.hasOwn(deps, name), `Unexpected dependency ${name}`); return deps[name];
  }, mod, mod.exports);
  return { edit: mod.exports.setStaffAccess, remove: mod.exports.removeStaffEmployee, reads, writes, refreshed,
    record: () => record, checks: () => checks };
}

test('employee edit and removal authenticate before inspecting or changing an employee', async () => {
  const a = actions({ authorized: false });
  await assert.rejects(a.edit(form()), e => e.auth === true);
  await assert.rejects(a.remove(form()), e => e.auth === true);
  assert.equal(a.checks(), 2); assert.deepEqual(a.reads, []); assert.deepEqual(a.writes, []);
});

test('employee actions reject owners, the current owner, unknown roles and malformed identifiers', async () => {
  for (const role of ['owner', 'admin', 'unknown']) {
    const a = actions({ directory: [{ user_id: EMPLOYEE, role }] });
    assert.deepEqual(await a.edit(form()), { error: 'denied' });
    assert.deepEqual(await a.remove(form()), { error: 'denied' });
    assert.deepEqual(a.writes, []);
  }
  const self = actions({ directory: [{ user_id: OWNER, role: 'operator' }] });
  assert.deepEqual(await self.edit(form({ employee_id: OWNER })), { error: 'denied' });
  assert.deepEqual(await self.remove(form({ employee_id: OWNER })), { error: 'denied' });
  assert.deepEqual(self.reads, []);
  const bad = actions();
  assert.deepEqual(await bad.remove(form({ employee_id: 'invalid' })), { error: 'invalid' });
  assert.deepEqual(bad.reads, []);
});

test('removal rejects a POST missing either separate confirmation', async () => {
  for (const values of [{ confirm_remove_access: '' }, { confirm_remove_access: 'no' }, { confirm_remove_team: '' }, { confirm_remove_team: 'confirm' }]) {
    const a = actions();
    assert.deepEqual(await a.remove(form(values)), { error: 'employee-removal-confirmation' });
    assert.deepEqual(a.reads, []); assert.deepEqual(a.writes, []);
  }
});

test('confirmed removal clears access and every capability without deleting identity, assignments or history', async () => {
  const a = actions();
  await assert.rejects(a.remove(form()), e => e.url === '/admin/staff?status=employee-removed');
  assert.equal(a.writes.length, 1);
  assert.equal(a.writes[0].table, 'staff_portal_access');
  assert.equal(a.writes[0].op, 'update');
  const saved = a.record();
  assert.deepEqual([saved.active, saved.can_create_casefiles, saved.can_message, saved.can_create_events, saved.commercial_permissions], [false, false, false, false, []]);
  assert.equal(saved.user_id, EMPLOYEE); assert.equal(saved.job_title, 'seller'); assert.equal(saved.granted_by, OWNER);
  assert.deepEqual(a.refreshed, ['/staff', '/admin/staff']);
});

test('an inactive or pending employee can be removed without creating an Auth account', async () => {
  for (const record of [{ ...original(), active: false }, null]) {
    const a = actions({ record });
    await assert.rejects(a.remove(form({ expected_updated_at: record ? STAMP : '', confirm_remove_team: 'REMOVE' })), e => e.url === '/admin/staff?status=employee-removed');
    assert.equal(a.writes.length, 1); assert.equal(a.record().active, false);
    assert.equal(a.writes[0].op, record ? 'update' : 'insert');
  }
});

test('editing cannot bypass the two-step removal flow, even with forged confirmation fields', async () => {
  const a = actions();
  assert.deepEqual(await a.edit(form({ active: 'no' })), { error: 'employee-removal-required' });
  assert.deepEqual(a.writes, []); assert.equal(a.record().active, true);
});

test('reactivation requires a fresh explicit review of retained assignments', async () => {
  const a = actions({ record: { active: false, commercial_permissions: [] } });
  assert.deepEqual(await a.edit(form()), { error: 'employee-activation-review' });
  assert.deepEqual(a.writes, []);
  const reviewed = form({ confirm_activation: 'yes' });
  reviewed.append('commercial_permissions', 'lead_create');
  await assert.rejects(a.edit(reviewed), e => e.url === '/admin/staff?status=employee-saved');
  assert.equal(a.record().active, true);
  assert.deepEqual(a.record().commercial_permissions, ['lead_create']);
});

test('employee edit saves the name and approved capabilities while rejecting invented permissions', async () => {
  const a = actions(), f = form({ display_name: 'Ana QA actualizada', job_title: 'support', can_message: 'yes' });
  f.append('commercial_permissions', 'sales_history'); f.append('commercial_permissions', 'owner');
  await assert.rejects(a.edit(f), e => e.url === '/admin/staff?status=employee-saved');
  assert.deepEqual(a.record().commercial_permissions, ['sales_history']);
  assert.equal(a.record().job_title, 'support'); assert.equal(a.record().can_message, true);
  assert.deepEqual(a.writes[1].values, { user_id: EMPLOYEE, display_name: 'Ana QA actualizada', is_listed: true });
});

test('an inactive employee edit leaves all permissions empty and never reactivates implicitly', async () => {
  const a = actions({ record: { active: false } }), f = form({ active: 'no', can_message: 'yes' });
  f.append('commercial_permissions', 'sale_close');
  await assert.rejects(a.edit(f), e => e.url === '/admin/staff?status=employee-saved');
  assert.equal(a.record().active, false); assert.equal(a.record().can_message, false);
  assert.deepEqual(a.record().commercial_permissions, []);
});

test('stale or concurrent updates cannot overwrite a newer employee record', async () => {
  for (const method of ['edit', 'remove']) {
    const stale = actions();
    assert.deepEqual(await stale[method](form({ expected_updated_at: 'older' })), { error: 'employee-stale' });
    assert.deepEqual(stale.writes, []);
    const concurrent = actions({ concurrentChange: true });
    assert.deepEqual(await concurrent[method](form()), { error: 'employee-stale' });
    assert.equal(concurrent.record().active, true);
    assert.deepEqual(concurrent.refreshed, []);
  }
});

test('provider failures preserve the submitted data and never report success', async () => {
  for (const method of ['edit', 'remove']) {
    const a = actions({ writeError: { code: '503' } }), f = form(), before = [...f.entries()];
    assert.deepEqual(await a[method](f), { error: 'failed' });
    assert.deepEqual([...f.entries()], before); assert.deepEqual(a.refreshed, []);
    const unavailable = actions({ directoryError: { message: 'provider unavailable' } });
    assert.deepEqual(await unavailable[method](form()), { error: 'failed' });
    assert.deepEqual(unavailable.writes, []);
  }
});

test('partial contact failure is reported separately after the permission change', async () => {
  const a = actions({ contactError: { code: '503' } });
  const f = form({ display_name: 'Nombre pendiente de confirmar' });
  const first = await a.edit(f);
  assert.equal(first.error, 'directory-failed');
  assert.equal(first.updatedAt, a.record().updated_at);
  assert.equal(f.get('display_name'), 'Nombre pendiente de confirmar');
  assert.equal(a.writes.length, 2);
  assert.deepEqual(a.refreshed, [], 'partial failure stays in the editor');
  f.set('expected_updated_at', first.updatedAt);
  const retry = await a.edit(f);
  assert.equal(retry.error, 'directory-failed');
  assert.ok(Date.parse(retry.updatedAt) > Date.parse(first.updatedAt), 'even immediate retries advance the record version');
});
