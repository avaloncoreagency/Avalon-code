// Protocol regression with the real pinned Supabase client, PGlite roles/RLS and the existing synthetic HTTP bridge.
const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');
const {PGlite}=require('@electric-sql/pglite');const {createClient}=require('@supabase/supabase-js');const {startBridge}=require('./support/rest-bridge.cjs');
const A='00000000-0000-4000-8000-0000000000a1',B='00000000-0000-4000-8000-0000000000b2';
test('bridge preserves PostgREST zero-versus-multiple semantics for optimistic updates',async t=>{
 const db=new PGlite();t.after(()=>db.close());await db.exec(fs.readFileSync('tests/sql/00_supabase_stub.sql','utf8'));
 await db.exec(`create table public.qa_bridge_rows(id uuid primary key,owner_id uuid not null,version int not null,value text);alter table public.qa_bridge_rows enable row level security;grant select,update on public.qa_bridge_rows to authenticated;create policy owner_rows on public.qa_bridge_rows for all to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid());insert into qa_bridge_rows values('${A}','${A}',2,'unchanged'),('${B}','${A}',2,'unchanged');`);
 const bridge=await startBridge(db,{users:new Map([['synthetic-owner',{id:A}],['synthetic-outsider',{id:B}]])});t.after(()=>bridge.close());
 const client=token=>createClient(bridge.url,'synthetic-public-key',{global:{headers:{Authorization:'Bearer '+token}},auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
 const owner=client('synthetic-owner');
 const stale=await owner.from('qa_bridge_rows').update({value:'stale'}).eq('id',A).eq('version',1).select('id').maybeSingle();
 assert.equal(stale.error,null);assert.equal(stale.data,null,'API can return its own conflict rather than a false service outage');
 const strict=await owner.from('qa_bridge_rows').update({value:'stale'}).eq('id',A).eq('version',1).select('id').single();
 assert.equal(strict.error.code,'PGRST116','single still requires exactly one row');
 const many=await owner.from('qa_bridge_rows').update({value:'touched'}).eq('owner_id',A).select('id').maybeSingle();
 assert.equal(many.error.code,'PGRST116');assert.match(many.error.details,/2 rows/,'multiple rows must never be hidden as not found');
 const denied=await client('synthetic-outsider').from('qa_bridge_rows').update({value:'forbidden'}).eq('id',A).select('id').maybeSingle();
 assert.equal(denied.error,null);assert.equal(denied.data,null);
 await db.exec('reset role');assert.ok((await db.query('select value from qa_bridge_rows')).rows.every(r=>r.value==='unchanged'),'singular mismatch rolls back and RLS still blocks outsider writes');
});

test('bridge mutation representations support a user_id primary key', async t => {
 const db = new PGlite(); t.after(() => db.close());
 await db.exec(fs.readFileSync('tests/sql/00_supabase_stub.sql', 'utf8'));
 // Same key and timestamp shape as staff_portal_access; no synthetic `id` column.
 await db.exec(`create table public.qa_bridge_access(user_id uuid primary key, granted_by uuid not null,
   active boolean not null, updated_at timestamptz not null);
   alter table public.qa_bridge_access enable row level security;
   grant select,insert,update on public.qa_bridge_access to authenticated;
   create policy owner_access on public.qa_bridge_access for all to authenticated
     using(granted_by=auth.uid()) with check(granted_by=auth.uid());
   insert into qa_bridge_access values('${B}','${A}',true,'2026-11-30T12:00:00.123456Z');`);
 const bridge = await startBridge(db, { users: new Map([['synthetic-owner', { id: A }], ['synthetic-outsider', { id: B }]]) });
 t.after(() => bridge.close());
 const client = token => createClient(bridge.url, 'synthetic-public-key', {
   global: { headers: { Authorization: 'Bearer ' + token } },
   auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
 });
 const owner = client('synthetic-owner');

 await t.test('PATCH returns the selected representation and preserves compare-and-swap', async () => {
   const before = await owner.from('qa_bridge_access').select('user_id,updated_at').eq('user_id', B).single();
   assert.equal(before.error, null);
   const saved = await owner.from('qa_bridge_access').update({ active: false, updated_at: '2026-11-30T12:00:01.654321Z' })
     .eq('user_id', B).eq('updated_at', before.data.updated_at).select('user_id,updated_at').maybeSingle();
   assert.equal(saved.error, null, JSON.stringify(saved.error));
   assert.deepEqual(saved.data, { user_id: B, updated_at: '2026-11-30T12:00:01.654321+00:00' }, 'only requested columns, with full timestamp precision');
   const stale = await owner.from('qa_bridge_access').update({ active: true }).eq('user_id', B)
     .eq('updated_at', before.data.updated_at).select('user_id,updated_at').maybeSingle();
   assert.equal(stale.error, null);
   assert.equal(stale.data, null, 'a stale version must not overwrite the employee access');
   const denied = await client('synthetic-outsider').from('qa_bridge_access').update({ active: true })
     .eq('user_id', B).select('user_id,updated_at').maybeSingle();
   assert.equal(denied.error, null);
   assert.equal(denied.data, null, 'the real RLS role still restricts the update');
   const current = await owner.from('qa_bridge_access').select('active,updated_at').eq('user_id', B).single();
   assert.equal(current.error, null);
   assert.deepEqual(current.data, { active: false, updated_at: saved.data.updated_at });
 });

 await t.test('POST returns the inserted representation without an id column', async () => {
   const inserted = await owner.from('qa_bridge_access').insert({ user_id: A, granted_by: A, active: true,
     updated_at: '2026-11-30T13:00:00.123456Z' }).select('user_id,updated_at').single();
   assert.equal(inserted.error, null, JSON.stringify(inserted.error));
   assert.deepEqual(inserted.data, { user_id: A, updated_at: '2026-11-30T13:00:00.123456+00:00' });
   const merged = await owner.from('qa_bridge_access').upsert({ user_id: A, granted_by: A, active: false,
     updated_at: '2026-11-30T13:00:01.654321Z' }, { onConflict: 'user_id' }).select('user_id,active,updated_at').single();
   assert.equal(merged.error, null, JSON.stringify(merged.error));
   assert.deepEqual(merged.data, { user_id: A, active: false, updated_at: '2026-11-30T13:00:01.654321+00:00' });
 });
});
