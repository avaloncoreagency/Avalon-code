// Staged public intake release gate: synthetic PostgreSQL only, no production tokens.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {createHash} = require('node:crypto');
const {PGlite} = require('@electric-sql/pglite');

const OWNER = '00000000-0000-4000-8000-0000000000a1';
const TOKEN = 'staged-synthetic-acceptance-' + 'z'.repeat(32);
const digest = value => createHash('sha256').update(value, 'utf8').digest('hex');
const payload = n => JSON.stringify({
  company: 'Staged Synthetic Shop', name: 'Test Operator',
  email: `staged${n}@shop.example.invalid`, message: 'Please build a booking website.',
  services: ['website'],
});

test('PREPARE remains compatible; ENFORCE removes only direct bypass, not valid gated submissions',
  {timeout:180000}, async t => {
    const db = new PGlite();
    t.after(() => db.close());
    await db.exec(fs.readFileSync('tests/sql/00_supabase_stub.sql','utf8'));
    await db.exec(`insert into auth.users(id) values('${OWNER}');`);
    for(const file of fs.readdirSync('supabase/migrations').filter(f=>f.endsWith('.sql')).sort()) {
      await db.exec(fs.readFileSync('supabase/migrations/'+file,'utf8'));
      if(file.startsWith('20261102053022')) await db.exec(`insert into agency_memberships values('${OWNER}','owner');`);
    }
    const as=async (role,query,params=[])=>{
      await db.exec(`reset role; set role ${role};`);
      try {return await db.query(query,params);} finally {await db.exec('reset role;');}
    };
    const original = 'select public.crm_public_inquiry($1::jsonb) as result';
    const wrapper = 'select public.crm_public_intake($1::jsonb,$2::text) as result';

    // Before preparation, existing public intake remains available.
    assert.equal((await as('anon',original,[payload(0)])).rows[0].result,'ok');

    await db.exec(fs.readFileSync('docs/sql/public-intake-prepare-review.sql','utf8'));
    assert.equal((await as('anon',original,[payload(1)])).rows[0].result,'ok',
      'PREPARE must not interrupt the existing form');
    assert.equal((await as('anon',wrapper,[payload(2),'invalid-token'])).rows[0].result,'unavailable');
    await assert.rejects(as('anon','select * from crm_private.intake_tokens'),/permission denied/);
    // ENFORCE must abort before any revocation when no token has been registered.
    await assert.rejects(db.exec(fs.readFileSync('docs/sql/public-intake-enforce-review.sql','utf8')), /intake_token_hash_missing/);
    await db.exec('rollback');
    assert.equal((await db.query("select has_function_privilege('anon','public.crm_public_inquiry(jsonb)','EXECUTE') as allowed")).rows[0].allowed,true);
    await db.query('insert into crm_private.intake_tokens(token_sha256,label) values($1,$2)',
      [digest(TOKEN),'synthetic-staged']);
    assert.equal((await as('anon',wrapper,[payload(2),TOKEN])).rows[0].result,'ok',
      'a valid server token may call the new wrapper');
    await assert.rejects(as('authenticated',wrapper,[payload(4),TOKEN]),/permission denied/,
      'an authenticated cookie cannot implicitly call the anon-only wrapper');

    // Inject a synthetic inherited grant to prove ENFORCE refuses incomplete revocation.
    await db.exec('create role intake_qa_inherited; grant intake_qa_inherited to anon; grant execute on function public.crm_public_inquiry(jsonb) to intake_qa_inherited;');
    await assert.rejects(db.exec(fs.readFileSync('docs/sql/public-intake-enforce-review.sql','utf8')), /intake_legacy_effective_grant_remaining/);
    await db.exec('rollback');
    await db.exec('revoke intake_qa_inherited from anon; revoke execute on function public.crm_public_inquiry(jsonb) from intake_qa_inherited; drop role intake_qa_inherited;');
    await db.exec(fs.readFileSync('docs/sql/public-intake-enforce-review.sql','utf8'));
    await assert.rejects(as('anon',original,[payload(3)]),/permission denied/,
      'the former direct route is retired');
    await assert.rejects(as('authenticated',original,[payload(3)]),/permission denied/);
    await assert.rejects(as('anon',"select public.crm_growth_funnel_submit('{}'::jsonb)"),/permission denied/);
    assert.equal((await as('anon',wrapper,[payload(3),TOKEN])).rows[0].result,'ok',
      'the gated form remains usable after ENFORCE');
    await db.query('update crm_private.intake_tokens set revoked_at=now() where token_sha256=$1',[digest(TOKEN)]);
    assert.equal((await as('anon',wrapper,[payload(4),TOKEN])).rows[0].result,'unavailable',
      'revocation does not restore the insecure direct path');

    const stored=Number((await db.query(
      "select count(*) n from crm_prospects where email like 'staged%@shop.example.invalid'"
    )).rows[0].n);
    assert.equal(stored,4,'only permitted synthetic requests were stored');
  });
