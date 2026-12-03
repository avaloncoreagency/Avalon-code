const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const { NextRequest } = require('next/server');

// Load the actual TypeScript handlers with isolated Supabase/Next adapters.
function load(file, mocks = {}) {
  const filename = path.resolve(file);
  const source = ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const loaded = { exports: {} };
  const localRequire = id => {
    if (id in mocks) return mocks[id];
    if (id === 'server-only') return {};
    // Employee portal is separately gated; existing owner-only Auth tests must
    // not accidentally redirect to staff due to unconfigured synthetic mocks.
    if (id === '@/lib/auth/staff') return { getStaffState: async () => ({ state: 'none' }) };
    if (id === '@/lib/security/turnstile') return load('src/lib/security/turnstile.ts');
    if (id === 'next/headers') return { headers: async () => new Headers(), cookies: async () => ({ get: () => undefined, set: () => {} }) };
    if (id === '@/lib/security/rate-limit') return load('src/lib/security/rate-limit.ts');
    if (id.startsWith('.')) return load(path.resolve(path.dirname(filename), id + '.ts'), mocks);
    return require(id);
  };
  new Function('require', 'module', 'exports', source)(localRequire, loaded, loaded.exports);
  return loaded.exports;
}
const policy = load('src/lib/auth/policy.ts');
function client({ role = 'owner', user = { id: 'verified-uuid', app_metadata: { provider: 'email' } }, authError = null, membershipError = null } = {}) {
  const calls = [];
  const db = {
    auth: { getUser: async () => ({ data: { user }, error: authError }), mfa: { getAuthenticatorAssuranceLevel: async () => ({ data: { currentLevel: 'aal1', nextLevel: 'aal1' }, error: null }) } },
    from(table) { calls.push(['from', table]); return this; },
    select(columns) { calls.push(['select', columns]); return this; },
    eq(key, value) { calls.push(['eq', key, value]); return this; },
    maybeSingle: async () => ({ data: role === null ? null : { role }, error: membershipError }),
  };
  return { db, calls };
}
const access = load('src/lib/auth/access.ts', { '@/lib/supabase/server': { createClient: async () => { throw Error('Unexpected client creation'); } } });
test('authorization verifies identity, then queries membership by verified UUID', async () => {
  const { db, calls } = client();
  assert.deepEqual(await access.getAuthorizedMember(db), { userId: 'verified-uuid', role: 'owner' });
  assert.deepEqual(calls, [['from', 'agency_memberships'], ['select', 'role'], ['eq', 'user_id', 'verified-uuid']]);
});
for (const [name, options] of Object.entries({ 'signed out': { user: null }, 'invalid identity': { authError: Error('forged token') }, nonmember: { role: null }, admin: { role: 'admin' }, operator: { role: 'operator' }, 'RLS failure': { membershipError: Error('denied') }, 'editable metadata spoof': { role: null, user: { id: 'attacker', app_metadata: { provider: 'email' }, user_metadata: { role: 'owner', provider: 'google' } } } })) {
  test(`authorization denies ${name}`, async () => assert.equal(await access.getAuthorizedMember(client(options).db), null));
}
test('callback origin rejects external inputs and non-HTTPS hosts', () => {
  for (const value of ['https://app.test/path', 'https://user:pass@app.test', 'http://app.test', 'javascript:alert(1)', 'https://app.test?next=https://evil.test']) {
    process.env.APP_ORIGIN = value; assert.throws(() => policy.getAppOrigin());
  }
  process.env.APP_ORIGIN = 'http://localhost:3000'; assert.equal(policy.getAppOrigin(), 'http://localhost:3000');
});
function callback({ authorized = true, exchangeError = null, invitedOperator = false } = {}) {
  const calls = [];
  const db = {
    auth: {
      exchangeCodeForSession: async code => { calls.push(['exchange', code]); return { error: exchangeError }; },
      getUser: async () => ({ data: { user: invitedOperator ? { id: 'verified-staff-uuid' } : null }, error: null }),
      signOut: async options => { calls.push(['logout', options]); return { error: null }; },
    },
    from: () => ({
      select() { return this; }, eq() { return this; },
      maybeSingle: async () => ({ data: invitedOperator ? { role: 'operator' } : null, error: null }),
    }),
  };
  return { calls, handler: load('src/app/admin/auth/callback/route.ts', {
    '@/lib/supabase/server': { createClient: async () => db },
    '@/lib/auth/access': { getAuthorizedMember: async () => authorized ? { role: 'owner' } : null, getOwnerState: async () => authorized ? { state: 'ok', userId: 'verified-uuid', role: 'owner' } : { state: 'none' } },
    '@/lib/auth/policy': policy,
    '@/lib/auth/email-flow': { grantPasswordFlow: async (id, purpose) => { calls.push(['invite-flow', id, purpose]); } },
  }).GET };
}
test('callback exchanges PKCE code and ignores malicious return destinations/host', async () => {
  process.env.APP_ORIGIN = 'http://localhost:3000';
  const { calls, handler } = callback();
  const result = await handler(new NextRequest('https://attacker.test/admin/auth/callback?code=synthetic&next=https://evil.test', { headers: { 'x-forwarded-host': 'evil.test' } }));
  assert.equal(result.headers.get('location'), 'http://localhost:3000/admin/dashboard');
  assert.deepEqual(calls, [['exchange', 'synthetic']]);
  assert.match(result.headers.get('cache-control'), /no-store/);
});
test('callback rejects nonmembers and closes their session', async () => {
  const { calls, handler } = callback({ authorized: false });
  const result = await handler(new NextRequest('http://localhost:3000/admin/auth/callback?code=synthetic'));
  assert.match(result.headers.get('location'), /error=unauthorized$/);
  assert.deepEqual(calls[1], ['logout', { scope: 'local' }]);
});
test('verified invited operator receives password setup, never the owner dashboard', async () => {
  const { calls, handler } = callback({ authorized: false, invitedOperator: true });
  const result = await handler(new NextRequest('http://localhost:3000/admin/auth/callback?code=verified-invite'));
  assert.equal(result.headers.get('location'), 'http://localhost:3000/admin/signup');
  assert.deepEqual(calls, [
    ['exchange', 'verified-invite'],
    ['invite-flow', 'verified-staff-uuid', 'invite'],
  ]);
});
test('callback rejects missing code, provider failure and failed exchange', async () => {
  for (const query of ['', '?error=access_denied&code=synthetic', '?code=synthetic']) {
    const { handler } = callback({ exchangeError: Error('invalid PKCE') });
    const result = await handler(new NextRequest('http://localhost:3000/admin/auth/callback' + query));
    assert.match(result.headers.get('location'), /error=callback$/);
  }
});
function middleware(authorized) {
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'synthetic';
  return load('src/lib/supabase/middleware.ts', {
    '@supabase/ssr': { createServerClient: (_url, _key, options) => { options.cookies.setAll([{ name: 'refreshed', value: 'synthetic', options: { httpOnly: true } }]); return {}; } },
    '@/lib/auth/access': { getAuthorizedMember: async () => authorized ? { role: 'owner' } : null, getOwnerState: async () => authorized ? { state: 'ok', userId: 'verified-uuid', role: 'owner' } : { state: 'none' } },
  }).updateSession;
}
test('middleware blocks every private page and API, preserving refreshed cookies', async () => {
  for (const route of ['/admin/dashboard', '/admin/crm', '/admin/login/nested', '/admin/auth/callback/nested', '/api/private', '/api/admin/test', '/dashboard/crm']) {
    const result = await middleware(false)(new NextRequest('http://localhost:3000' + route));
    if (route.startsWith('/api/')) assert.equal(result.status, 401);
    else assert.equal(result.headers.get('location'), 'http://localhost:3000/admin/login');
    assert.equal(result.cookies.get('refreshed').value, 'synthetic');
    assert.match(result.headers.get('cache-control'), /no-store/);
  }
});
test('middleware permits login/callback, allows owners, redirects signed-in owner', async () => {
  for (const route of ['/admin/login', '/admin/auth/callback']) assert.equal((await middleware(false)(new NextRequest('http://localhost:3000' + route))).status, 200);
  assert.equal((await middleware(true)(new NextRequest('http://localhost:3000/admin/dashboard'))).status, 200);
  assert.match((await middleware(true)(new NextRequest('http://localhost:3000/admin/login'))).headers.get('location'), /admin\/dashboard$/);
});
test('legacy GET redirects while dashboard POST logout remains available', async () => {
  assert.match((await middleware(true)(new NextRequest('http://localhost:3000/login'))).headers.get('location'), /admin\/login$/);
  assert.match((await middleware(true)(new NextRequest('http://localhost:3000/dashboard'))).headers.get('location'), /admin\/dashboard$/);
  assert.equal((await middleware(true)(new NextRequest('http://localhost:3000/dashboard', { method: 'POST' }))).status, 200);
});
test('existing logout calls Supabase signOut before redirecting', async () => {
  let signedOut = false;
  const action = load('src/app/dashboard/actions.ts', {
    '@/lib/supabase/server': { createClient: async () => ({ auth: { signOut: async () => { signedOut = true; } } }) },
    'next/navigation': { redirect: location => { assert.equal(signedOut, true); throw Error(location); } },
  });
  await assert.rejects(action.signOut(), /\/login/);
});
test('password login validates input without requiring a feature flag', async () => {
  delete process.env.AUTH_PASSWORD_LOGIN_ENABLED;
  const actions = load('src/app/login/actions.ts', {
    '@/lib/supabase/server': {}, '@/lib/auth/access': {}, '@/lib/auth/policy': policy,
    'next/navigation': { redirect: location => { throw Error(location); } },
  });
  await assert.rejects(actions.signIn(new FormData()), /error=invalid/);
});
test('password sign-in trims and normalizes email without touching password', async () => {
  const calls = [];
  const actions = load('src/app/login/actions.ts', {
    '@/lib/supabase/server': { createClient: async () => ({ auth: {
      signInWithPassword: async input => { calls.push(input); return { error: null }; },
    } }) },
    '@/lib/auth/access': { getOwnerState: async () => ({ state: 'ok', userId: 'verified-uuid', role: 'owner' }) },
    'next/navigation': { redirect: location => { throw Error(location); } },
  });
  const form = new FormData();
  form.set('email', '  OWNER@EXAMPLE.TEST  ');
  form.set('password', 'Synthetic-Pass-WORD');
  await assert.rejects(actions.signIn(form), /dashboard/);
  assert.deepEqual(calls, [{ email: 'owner@example.test', password: 'Synthetic-Pass-WORD' }]);
});
test('Google OAuth is not offered as a direct server login action', () => {
  const actions = load('src/app/login/actions.ts', {
    '@/lib/supabase/server': {}, '@/lib/auth/access': {},
    'next/navigation': { redirect: location => { throw Error(location); } },
  });
  assert.equal(actions.signInWithGoogle, undefined);
});
test('verified legacy Google identities still require owner membership', async () => {
  const google = client({ user: { id: 'google-owner', app_metadata: { provider: 'google' } } });
  assert.deepEqual(await access.getAuthorizedMember(google.db), { userId: 'google-owner', role: 'owner' });
  assert.equal(await access.getAuthorizedMember(client({ role: null, user: { id: 'google-other', app_metadata: { provider: 'google' } } }).db), null);
});
test('password-only login authenticates verified owners and has no Google action', async () => {
  process.env.APP_ORIGIN = 'http://localhost:3000';
  let provided;
  const db = { auth: {
    signInWithPassword: async input => { provided = input; return { error: null }; },
    signOut: async () => { throw Error('Unexpected sign out'); },
  } };
  const actions = load('src/app/login/actions.ts', {
    '@/lib/supabase/server': { createClient: async () => db },
    '@/lib/auth/access': { getOwnerState: async () => ({ state: 'ok', userId: 'synthetic-owner', role: 'owner' }) },
    '@/lib/auth/policy': policy,
    'next/navigation': { redirect: location => { throw Error(location); } },
  });
  assert.equal(typeof actions.signInWithGoogle, 'undefined');
  const form = new FormData();
  form.set('email', 'owner@example.invalid');
  form.set('password', 'synthetic-secret');
  await assert.rejects(actions.signIn(form), /\/admin\/dashboard/);
  assert.deepEqual(provided, { email: 'owner@example.invalid', password: 'synthetic-secret' });
});

test('password-only login rejects a nonmember and clears its session', async () => {
  let signedOut = false;
  const db = { auth: {
    signInWithPassword: async () => ({ error: null }),
    signOut: async options => { assert.deepEqual(options, { scope: 'local' }); signedOut = true; return { error: null }; },
  } };
  const actions = load('src/app/login/actions.ts', {
    '@/lib/supabase/server': { createClient: async () => db },
    '@/lib/auth/access': { getOwnerState: async () => ({ state: 'none' }) },
    '@/lib/auth/policy': policy,
    'next/navigation': { redirect: location => { throw Error(location); } },
  });
  const form = new FormData();
  form.set('email', 'nonmember@example.invalid');
  form.set('password', 'synthetic-secret');
  await assert.rejects(actions.signIn(form), /error=unauthorized/);
  assert.equal(signedOut, true);
});

test('password-only login does not expose invalid-credentials details', async () => {
  const actions = load('src/app/login/actions.ts', {
    '@/lib/supabase/server': { createClient: async () => ({ auth: { signInWithPassword: async () => ({ error: { code: 'invalid_credentials', status: 400, message: 'Invalid login credentials' } }) } }) },
    '@/lib/auth/access': { getOwnerState: async () => { throw Error('Should not authorize'); } },
    '@/lib/auth/policy': policy,
    'next/navigation': { redirect: location => { throw Error(location); } },
  });
  const form = new FormData();
  form.set('email', 'unknown@example.invalid');
  form.set('password', 'synthetic-secret');
  await assert.rejects(actions.signIn(form), /error=invalid/);
});

test('callback returns a clear uncached 503 when application origin is missing', async () => {
  const saved = process.env.APP_ORIGIN;
  delete process.env.APP_ORIGIN;
  try {
    const { handler } = callback();
    const result = await handler(new NextRequest('http://localhost:3000/admin/auth/callback?code=synthetic'));
    assert.equal(result.status, 503);
    assert.match(result.headers.get('cache-control'), /no-store/);
    assert.equal(result.headers.get('location'), null);
  } finally { process.env.APP_ORIGIN = saved; }
});

test('private password setup requires a verified purpose-bound link and never inserts membership', async () => {
  process.env.AUTH_PASSWORD_LOGIN_ENABLED = 'true';
  let proof = false, updated = false, cleared = false;
  const actions = load('src/app/admin/password-actions.ts', {
    '@/lib/supabase/server': { createClient: async () => ({ auth: {
      getUser: async () => ({ data: { user: { id: 'verified-user' } }, error: null }),
      updateUser: async ({ password }) => { assert.equal(password, 'synthetic-password-123'); updated = true; return { error: null }; },
      signOut: async () => ({ error: null }),
    } }) },
    '@/lib/auth/policy': policy,
    '@/lib/auth/email-flow': { validPasswordFlow: async (id, type) => { assert.equal(id, 'verified-user'); assert.equal(type, 'invite'); return proof; }, clearPasswordFlow: async () => { cleared = true; } },
    'next/navigation': { redirect: path => { throw Error(path); } },
  });
  const form = new FormData(); form.set('flow', 'invite'); form.set('password', 'synthetic-password-123'); form.set('confirm', 'synthetic-password-123');
  await assert.rejects(actions.savePassword(form), /error=expired/); assert.equal(updated, false);
  proof = true; await assert.rejects(actions.savePassword(form), /updated=1/); assert.equal(updated, true); assert.equal(cleared, true);
  delete process.env.AUTH_PASSWORD_LOGIN_ENABLED;
});
test('recovery responses do not reveal whether Supabase recognizes an email', async () => {
  process.env.AUTH_PASSWORD_LOGIN_ENABLED = 'true';
  const actions = load('src/app/admin/password-actions.ts', {
    '@/lib/supabase/server': { createClient: async () => ({ auth: { resetPasswordForEmail: async () => { throw Error('unknown account'); } } }) },
    '@/lib/auth/policy': policy, '@/lib/auth/email-flow': {},
    'next/navigation': { redirect: path => { throw Error(path); } },
  });
  const form = new FormData(); form.set('email', 'synthetic@example.test');
  await assert.rejects(actions.requestRecovery(form), /forgot-password\?sent=1/);
  delete process.env.AUTH_PASSWORD_LOGIN_ENABLED;
});
test('email-flow proof rejects tampering, wrong user and wrong purpose', async () => {
  process.env.AUTH_FLOW_SECRET = 'synthetic-test-only-secret-at-least-32-characters';
  let cookie;
  const flow = load('src/lib/auth/email-flow.ts', {
    'next/headers': { cookies: async () => ({ set: (_name, value) => { cookie = value; }, get: () => cookie ? { value: cookie } : undefined }) },
  });
  await flow.grantPasswordFlow('verified-user', 'invite');
  assert.equal(await flow.validPasswordFlow('verified-user', 'invite'), true);
  assert.equal(await flow.validPasswordFlow('different-user', 'invite'), false);
  assert.equal(await flow.validPasswordFlow('verified-user', 'recovery'), false);
  cookie += 'tampered';
  assert.equal(await flow.validPasswordFlow('verified-user', 'invite'), false);
  await flow.clearPasswordFlow();
  assert.equal(await flow.validPasswordFlow('verified-user', 'invite'), false);
  delete process.env.AUTH_FLOW_SECRET;
});
test('SMTP-free magiclink verifies identity before granting password setup, without owner provisioning', async () => {
  process.env.AUTH_PASSWORD_LOGIN_ENABLED = 'true';
  process.env.APP_ORIGIN = 'http://localhost:3000';
  let verified = false;
  const route = load('src/app/admin/auth/confirm/route.ts', {
    '@/lib/supabase/server': { createClient: async () => ({ auth: { verifyOtp: async input => {
      assert.equal(input.type, 'magiclink'); verified = true;
      return { data: { user: { id: '00000000-0000-4000-8000-000000000002' } }, error: null };
    } } }) },
    '@/lib/auth/policy': policy,
    '@/lib/auth/email-flow': { grantPasswordFlow: async (id, purpose) => {
      assert.equal(verified, true); assert.equal(id, '00000000-0000-4000-8000-000000000002'); assert.equal(purpose, 'invite');
    } },
  });
  const response = await route.GET(new NextRequest('http://localhost:3000/admin/auth/confirm?type=magiclink&token_hash=synthetic'));
  assert.equal(response.headers.get('location'), 'http://localhost:3000/admin/signup');
  delete process.env.AUTH_PASSWORD_LOGIN_ENABLED;
});

test('email owner remains authorized even with obsolete password flag false', async () => {
  process.env.AUTH_PASSWORD_LOGIN_ENABLED = 'false';
  try {
    const {db}=client({user:{id:'email-owner',app_metadata:{provider:'email'}}});
    assert.deepEqual(await access.getAuthorizedMember(db),{userId:'email-owner',role:'owner'});
  } finally { delete process.env.AUTH_PASSWORD_LOGIN_ENABLED; }
});

test('owner login distinguishes bad passwords from Supabase outages, without leaking credentials', async () => {
  const cases = [
    { name: 'known invalid credentials', error: { code: 'invalid_credentials', status: 400, message: 'Invalid login credentials' }, expected: 'invalid' },
    { name: 'email not confirmed', error: { code: 'email_not_confirmed', status: 400 }, expected: 'invalid' },
    { name: 'legacy invalid credentials', error: { status: 400, message: 'Invalid login credentials' }, expected: 'invalid' },
    { name: 'legacy SDK error field', error: { status: 400, message: 'invalid_credentials' }, expected: 'invalid' },
    { name: 'Supabase unavailable', error: { code: 'unexpected_failure', status: 503 }, expected: 'unavailable' },
    { name: 'network failure', error: { status: 0, message: 'fetch failed' }, expected: 'unavailable' },
    { name: 'unknown configuration error', error: { code: 'provider_disabled', status: 400 }, expected: 'unavailable' },
    { name: 'API rate limit', error: { code: 'over_request_rate_limit', status: 429 }, expected: 'throttled' },
  ];
  const rateLimit = {
    AUTH_RULES: { loginPerIp: {limit: 20,windowMs: 10000}, loginPerAccount: {limit: 8,windowMs: 10000} },
    authLimiter: { hit: () => ({ allowed: true }), reset: () => {} },
    clientIp: () => 'test', hashKey: (_scope, val) => val,
  };
  for (const sample of cases) {
    let called = 0;
    const actions = load('src/app/login/actions.ts', {
      '@/lib/security/rate-limit': rateLimit,
      '@/lib/supabase/server': { createClient: async () => ({ auth: {
        signInWithPassword: async () => { called++; return { error: sample.error }; },
      } }) },
      '@/lib/auth/access': { getOwnerState: async () => { throw Error('Must not check membership after failed auth'); } },
      'next/navigation': { redirect: location => { throw Error(location); } },
    });
    const form = new FormData();
    form.set('email', 'owner@example.invalid');
    form.set('password', 'Synthetic-Secret-DO-NOT-LOG');
    await assert.rejects(actions.signIn(form), new RegExp('error=' + sample.expected + '$'), sample.name);
    assert.equal(called, 1, sample.name);
  }
  for (const source of ['client_error', 'server_error']) {
    const actions = load('src/app/login/actions.ts', {
      '@/lib/security/rate-limit': rateLimit,
      '@/lib/supabase/server': { createClient: async () => {
        if (source === 'client_error') throw Error('Supabase config unavailable');
        return { auth: { signInWithPassword: async () => { throw Error('Supabase fetch failed'); } } };
      } },
      '@/lib/auth/access': { getOwnerState: async () => { throw Error('Should not be called'); } },
      'next/navigation': { redirect: location => { throw Error(location); } },
    });
    const form = new FormData();
    form.set('email', 'owner@example.invalid'); form.set('password', 'Synthetic-Secret');
    await assert.rejects(actions.signIn(form), /error=unavailable$/);
  }
});

test('login translations explain service outage separately in both languages', () => {
  const content = fs.readFileSync('src/components/auth/login-panel.tsx', 'utf8');
  assert.match(content, /unavailable: "Avalon could not connect to authentication/);
  assert.match(content, /unavailable: "Avalon no pudo conectar con el servicio/);
  assert.match(content, /unavailable: t.unavailable/);
  const login = fs.readFileSync('src/app/login/actions.ts', 'utf8');
  assert.doesNotMatch(login, /console\.(log|error|warn)[^\n]*\b(email|password)\b/);
});
