const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { spawn } = require('node:child_process');
const { createServer } = require('node:http');
const { setTimeout: delay } = require('node:timers/promises');
const { PGlite } = require('@electric-sql/pglite');
const { chromium } = require('playwright');
const { startBridge } = require('./support/rest-bridge.cjs');
const stopChild = require('./support/stop-child.cjs');

const BASE = '/admin/settings/dev-mode';
const owners = ['00000000-0000-4000-8000-0000000000a1','00000000-0000-4000-8000-0000000000b2'];
const operator = '00000000-0000-4000-8000-0000000000c3';

test('Dev Mode: owner navigation, same source, catalog write, operator denial and responsive widths', { timeout: 180000 }, async t => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(fs.readFileSync('tests/sql/00_supabase_stub.sql','utf8'));
  const users = new Map(), sessions = new Map();
  const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
  for (const [i,id] of [...owners,operator].entries()) {
    const user = { id, email: `owner-${i}@example.invalid`, aud: 'authenticated', role: 'authenticated', app_metadata: {provider:'email'}, user_metadata:{}, identities:[], created_at:'2026-01-01T00:00:00Z' };
    const exp = Math.floor(Date.now()/1000)+3600;
    const access_token = `${encode({alg:'HS256',typ:'JWT'})}.${encode({sub:id,exp,role:'authenticated',aal:'aal1'})}.${encode('synthetic')}`;
    users.set(access_token,user);
    sessions.set(id,{access_token,refresh_token:'synthetic',token_type:'bearer',expires_at:exp,expires_in:3600,user});
    await db.query('insert into auth.users(id,email) values($1,$2)',[id,user.email]);
  }
  for (const file of fs.readdirSync('supabase/migrations').filter(f=>f.endsWith('.sql')).sort()) {
    await db.exec(fs.readFileSync('supabase/migrations/'+file,'utf8'));
    if (file.startsWith('20261102053022')) await db.query("insert into agency_memberships values($1,'owner'),($2,'owner'),($3,'operator')",[...owners,operator]);
  }
  await db.exec(`set request.jwt.claim.sub='${owners[0]}'; set role authenticated;`);
  const pid = (await db.query("insert into os_projects(module,name) values('website','Proyecto fuente QA') returning id")).rows[0].id;
  await db.exec('reset role');
  const bridge = await startBridge(db,{users});
  t.after(() => bridge.close());
  const reservation = createServer();
  await new Promise(resolve=>reservation.listen(0,'127.0.0.1',resolve));
  const port = reservation.address().port;
  await new Promise(resolve=>reservation.close(resolve));
  const origin = 'http://localhost:'+port;
  const app = spawn(process.execPath,[require.resolve('next/dist/bin/next'),'start','--hostname','127.0.0.1','-p',String(port)],{
    env:{PATH:process.env.PATH,HOME:process.env.HOME,APP_ORIGIN:origin,NEXT_PUBLIC_SUPABASE_URL:bridge.url,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:'synthetic-key',BRIDGE_PUBLIC_READ_DISABLED:'true'},stdio:['ignore','pipe','pipe'],
  });
  let log = '';
  app.stderr.on('data', chunk => { log += chunk; });
  t.after(() => stopChild(app));
  for (let i=0;;i++) {
    try { if ((await fetch(origin+'/admin/login')).ok) break; } catch {}
    if (i >= 100 || app.exitCode !== null) assert.fail(log);
    await delay(150);
  }
  const cookie = id => 'base64-'+encode(sessions.get(id));
  for (const id of [null,operator]) {
    const response = await fetch(origin+BASE+'/repositories',{redirect:'manual',headers:id?{cookie:'sb-127-auth-token='+cookie(id)}:{}});
    assert.equal(response.status,307);
    assert.match(response.headers.get('location'), /\/admin\/login/);
  }
  const browser = await chromium.launch();
  t.after(() => browser.close());
  for (const [i,id] of owners.entries()) {
    const context = await browser.newContext();
    await context.addCookies([{name:'sb-127-auth-token',value:cookie(id),url:origin},{name:'avalon-lang',value:i===0?'es':'en',url:origin}]);
    const page = await context.newPage();
    await page.goto(origin+'/admin/settings');
    await page.getByRole('link',{name:i===0?'Abrir Dev Mode':'Open Dev Mode'}).click();
    await page.getByRole('heading',{name:'Developer Mode',exact:true}).waitFor();
    await page.getByRole('navigation',{name:i===0?'Herramientas de ingeniería':'Engineering tools'}).getByRole('link',{name:'Bridges',exact:true}).click();
    for (const label of ['Dev Bridge','Project Bridge','Creative Bridge']) await page.getByRole('heading',{name:label,exact:true}).waitFor();
    await page.goto(origin+BASE+'/source?q=Proyecto');
    const source = await page.getByRole('link',{name:i===0?'Archivos, versiones y respaldo':'Files, versions and backup'}).getAttribute('href');
    assert.equal(source,'/admin/workspace/library/'+pid);
    await page.goto(origin+'/admin/workspace/products/'+pid);
    assert.equal(await page.getByRole('link',{name:i===0?'Código fuente':'Source code',exact:true}).getAttribute('href'),source);
    await page.goto(origin+BASE+'/repositories');
    if (i===0) {
      await page.getByText('Registrar repositorio',{exact:true}).click();
      await page.getByLabel('Nombre',{exact:true}).fill('Fixture repository');
      await page.getByLabel('GitHub URL').fill('https://github.com/example/fixture');
      await page.getByRole('button',{name:'Registrar',exact:true}).click();
      await page.getByText('Cambio guardado.',{exact:true}).waitFor();
      await page.reload();
    }
    await page.getByRole('heading',{name:'Fixture repository'}).waitFor();
    for (const width of [320,375,390,430,768,1440]) {
      await page.setViewportSize({width,height:850});
      for (const section of ['bridges','source','repositories','superpowers']) {
        await page.goto(origin+BASE+'/'+section);
        const overflow = await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
        assert.ok(overflow<=1, `${section} at ${width}px: ${overflow}px`);
        if (i===0 && process.env.EVIDENCE_DIR && [390,1440].includes(width)) {
          fs.mkdirSync(process.env.EVIDENCE_DIR,{recursive:true});
          await page.screenshot({path:`${process.env.EVIDENCE_DIR}/${section}-${width}.png`,fullPage:true});
        }
      }
    }
    await context.close();
  }
});
