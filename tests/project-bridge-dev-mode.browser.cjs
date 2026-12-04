const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { randomUUID,createHash } = require('node:crypto');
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
  const importId = randomUUID(), toolToken = 'avb_'+ 'G'.repeat(32);
  const digest = createHash('sha256').update(toolToken).digest('hex');
  await db.query("insert into os_project_imports(id,category,original_name,source_tool,archive_path,idempotency_key) values($1,'website','qa.zip','manual',$2,'test-source-reference')",[importId,`incoming/${owners[0]}/${importId}.zip`]);
  const version = (await db.query(`insert into os_project_versions(project_id,number,kind,import_id,source_tool,framework,entry_path,deployable,file_count,total_bytes,content_digest)
    values($1,1,'import',$2,'manual','static','index.html','static',1,1,$3) returning id`,[pid,importId,'d'.repeat(64)])).rows[0].id;
  await db.query("insert into os_project_files(version_id,path,sha256,size,mime) values($1,'index.html',$2,1,'text/html')",[version,'f'.repeat(64)]);
  await db.query("update os_project_versions set sealed=true where id=$1",[version]);
  await db.exec(`set request.jwt.claims='{"aal":"aal2"}'`);
  await db.query(`insert into os_project_api_tokens(name,token_sha256,prefix,scopes,expires_at,source_project_id,source_version_id)
    values('QA reader',$1,'avb_GGGG',array['source:reference'],now()+interval '1 day',$2,$3)`,[digest,pid,version]);
  const legacy = (await db.query("insert into os_projects(module,name) values('website','Website legacy QA') returning id")).rows[0].id;
  const legacyImport = randomUUID();
  await db.query("insert into os_project_imports(id,category,original_name,source_tool,archive_path,idempotency_key) values($1,'website','legacy.zip','manual',$2,'test-legacy-source')",[legacyImport,`incoming/${owners[0]}/${legacyImport}.zip`]);
  const legacyVersion = (await db.query(`insert into os_project_versions(project_id,number,kind,import_id,source_tool,framework,entry_path,deployable,file_count,total_bytes,content_digest)
    values($1,1,'import',$2,'manual','static','index.html','static',1,1,$3) returning id`,[legacy,legacyImport,'e'.repeat(64)])).rows[0].id;
  await db.query("insert into os_project_files(version_id,path,sha256,size,mime) values($1,'index.html',$2,1,'text/html')",[legacyVersion,'e'.repeat(64)]);
  await db.query("update os_project_versions set sealed=true where id=$1",[legacyVersion]);
  await db.exec('reset role; reset request.jwt.claims');
  const bridge = await startBridge(db,{users});
  t.after(() => bridge.close());
  const reservation = createServer();
  await new Promise(resolve=>reservation.listen(0,'127.0.0.1',resolve));
  const port = reservation.address().port;
  await new Promise(resolve=>reservation.close(resolve));
  const origin = 'http://localhost:'+port;
  const app = spawn(process.execPath,[require.resolve('next/dist/bin/next'),'start','--hostname','127.0.0.1','-p',String(port)],{
    env:{PATH:process.env.PATH,HOME:process.env.HOME,APP_ORIGIN:origin,NEXT_PUBLIC_SUPABASE_URL:bridge.url,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:'synthetic-key',BRIDGE_PUBLIC_READ_DISABLED:'true',AVALON_PRODUCT_CONTINUITY_PROJECT_IDS:pid},stdio:['ignore','pipe','pipe'],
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
    for (const section of ['repositories','infrastructure']) {
      const response = await fetch(origin+BASE+'/'+section,{redirect:'manual',headers:id?{cookie:'sb-127-auth-token='+cookie(id)}:{}});
      assert.equal(response.status,307);
      assert.match(response.headers.get('location'), /\/admin\/login/);
    }
  }
  const continuity = origin+`/admin/dev-bridge/products/${pid}?version=${version}`;
  for (const id of [null,operator]) {
    const response = await fetch(continuity,{redirect:'manual',headers:id?{cookie:'sb-127-auth-token='+cookie(id)}:{}});
    assert.equal(response.status,307);
    assert.match(response.headers.get('location'), /\/admin\/login/);
  }
  for (const id of owners) {
    const response = await fetch(continuity,{headers:{cookie:'sb-127-auth-token='+cookie(id)}});
    assert.equal(response.status,200);
    const html = await response.text();
    assert.match(html,/Proyecto fuente QA/);
    assert.match(html,/Pendiente de repositorio|Repository pending/);
    assert.match(html,new RegExp('/admin/workspace/library/'+pid+'\\?version='+version+'#pv'));
  }
  const mismatched = await fetch(continuity.replace(version,randomUUID()),{
    redirect:'manual',headers:{cookie:'sb-127-auth-token='+cookie(owners[0])},
  });
  assert.equal(mismatched.status,404);
  const route = origin+`/api/project-bridge/v1/source/${pid}/${version}`;
  const previewUrl = origin+`/admin/workspace/library/${pid}/preview?version=${version}&page=index.html`;
  for (const id of [null, operator]) {
    const deniedPreview = await fetch(previewUrl, { redirect: 'manual', headers: id ? { cookie: 'sb-127-auth-token='+cookie(id) } : {} });
    assert.ok([307,401,403].includes(deniedPreview.status));
  }
  assert.equal((await fetch(route)).status,401);
  const allowed = await fetch(route,{headers:{authorization:'Bearer '+toolToken}});
  assert.equal(allowed.status,200);
  assert.match(allowed.headers.get('cache-control'), /no-store/);
  const reference = await allowed.json();
  assert.equal(reference.project_id,pid);
  assert.equal(reference.version_id,version);
  assert.equal((await fetch(route,{headers:{authorization:'Bearer '+toolToken}})).status,429);
  assert.equal((await fetch(route,{method:'POST',headers:{authorization:'Bearer '+toolToken}})).status,401);
  const browser = await chromium.launch();
  t.after(() => browser.close());
  for (const [i,id] of owners.entries()) {
    const context = await browser.newContext();
    await context.addCookies([{name:'sb-127-auth-token',value:cookie(id),url:origin},{name:'avalon-lang',value:i===0?'es':'en',url:origin}]);
    const page = await context.newPage();
    await page.goto(origin+'/admin/settings');
    assert.equal(await page.locator('a[href="/admin/dev-bridge"]').count(),0,'Dev Bridge belongs in Dev Mode, outside the main menu');
    await page.getByRole('link',{name:i===0?'Abrir Dev Mode':'Open Dev Mode'}).click();
    await page.getByRole('heading',{name:'Developer Mode',exact:true}).waitFor();
    const reviewCount = page.locator('section').filter({has:page.getByRole('heading',{name:i===0?'Versiones con revisión de fuente':'Source-reviewed versions',exact:true})});
    assert.equal(await reviewCount.locator('p').first().innerText(),'0','empty source reviews are zero, not an unavailable counter');
    assert.equal(await page.getByRole('navigation',{name:i===0?'Herramientas de ingeniería':'Engineering tools'}).locator('[aria-current="page"]').getAttribute('href'),BASE);
    await page.getByRole('navigation',{name:i===0?'Herramientas de ingeniería':'Engineering tools'}).getByRole('link',{name:'Bridges',exact:true}).click();
    for (const label of ['Dev Bridge','Project Bridge','Creative Bridge']) await page.getByRole('heading',{name:label,exact:true}).waitFor();
    assert.equal(await page.getByRole('link',{name:i===0?'Registro de desarrollo':'Development ledger',exact:true}).getAttribute('href'),'/admin/dev-bridge/ledger');
    assert.equal(await page.locator('a[href="/admin/dev-bridge/ledger"]').count(),1);
    await page.getByRole('link',{name:i===0?'Abrir Dev Bridge':'Open Dev Bridge',exact:true}).click();
    await page.getByRole('heading',{name:'Developer Mode',exact:true}).waitFor();
    assert.equal(await page.getByRole('navigation',{name:i===0?'Herramientas de ingeniería':'Engineering tools'}).locator('[aria-current="page"]').getAttribute('href'),BASE+'/bridges');
    await page.goto(origin+'/admin/dev-bridge/ledger');
    await page.getByRole('heading',{name:'Developer Mode',exact:true}).waitFor();
    assert.equal(await page.getByRole('navigation',{name:i===0?'Herramientas de ingeniería':'Engineering tools'}).locator('[aria-current="page"]').getAttribute('href'),BASE+'/bridges');
    await page.goto(origin+BASE+'/source?q=Proyecto');
    const source = await page.getByRole('link',{name:i===0?'Archivos, versiones y respaldo':'Files, versions and backup'}).getAttribute('href');
    assert.equal(source,'/admin/workspace/library/'+pid+'?version='+version);
    await page.goto(origin+'/admin/workspace/website-designer/'+pid);
    const openPreview = page.getByRole('link',{name:i===0?'Vista previa del sitio importado':'Preview imported site'});
    assert.equal(await openPreview.getAttribute('href'),source.split('?')[0]+'#pv');
    if (i===0) {
      let attempts=0;
      await page.route(previewUrl,route=>{
        attempts++;
        return attempts===1 ? route.fulfill({status:503,json:{error:'files_unavailable'}}) :
          route.fulfill({json:{html:'<!doctype html><h1>Sitio QA</h1>',stats:{inlined:0,skipped:0,external:0}}});
      });
    }
    await openPreview.click();
    await page.waitForURL(/#pv$/);
    const preview=page.locator('section[aria-labelledby="pv"]');
    await page.locator('#source-handoff-heading').waitFor();
    assert.equal(await preview.evaluate(section=>!!(section.compareDocumentPosition(document.querySelector('#source-handoff-heading')) & Node.DOCUMENT_POSITION_FOLLOWING)),true);
    if (i===0) {
      await preview.getByRole('alert').waitFor();
      assert.equal(await preview.getByText('Cargando vista previa…').count(),0);
      await preview.getByRole('button',{name:'Reintentar'}).click();
      const frame=preview.locator('iframe');
      assert.equal(await frame.getAttribute('sandbox'),'allow-scripts allow-forms');
      await frame.contentFrame().getByRole('heading',{name:'Sitio QA'}).waitFor();
      await page.unroute(previewUrl);
    }
    await page.goto(origin+source);
    const handoff=page.getByRole('region',{name:i===0?'Continuar desarrollo':'Continue development'});
    await handoff.waitFor();
    const contextBox=handoff.getByRole('textbox',{name:i===0?'Contexto técnico privado':'Private technical context'});
    const prompt=await contextBox.inputValue();
    const metadata=JSON.parse(prompt.split('--- JSON CONTEXT ---\n')[1]);
    assert.equal(metadata.project.id,pid);
    assert.equal(metadata.source_version.id,version);
    assert.equal(metadata.source_location,source);
    assert.equal(metadata.repository_state,'missing');
    assert.equal(metadata.source_review.state,'pending');
    assert.equal(metadata.independent_recovery.state,'pending');
    assert.equal(await contextBox.isEditable(),false);
    assert.ok(!prompt.includes(toolToken));
    assert.ok(!prompt.includes('synthetic-key'));
    await page.evaluate(() => Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{throw new Error('clipboard denied')}}}));
    await handoff.getByRole('button',{name:i===0?'Copiar prompt para Claude Code o Codex':'Copy prompt for Claude Code or Codex'}).click();
    await handoff.getByText(i===0?'Texto seleccionado; cópialo manualmente.':'Text selected; copy it manually.',{exact:true}).waitFor();
    assert.equal(await contextBox.evaluate(el=>el.selectionEnd-el.selectionStart),prompt.length);
    const wrongVersion=await page.goto(origin+'/admin/workspace/library/'+pid+'?version='+randomUUID());
    assert.ok([200,404].includes(wrongVersion.status())); // Next can stream a not-found page with status 200.
    assert.equal(await page.locator('#source-handoff-heading').count(),0);
    await page.goto(origin+'/admin/workspace/products/'+pid);
    assert.equal(await page.getByRole('link',{name:i===0?'Código fuente':'Source code',exact:true}).getAttribute('href'),source.split('?')[0]);
    await page.goto(origin+BASE+'/repositories');
    if (i===0) {
      await page.getByText('Registrar repositorio',{exact:true}).click();
      await page.getByLabel('Nombre',{exact:true}).fill('Fixture repository');
      await page.getByLabel('GitHub URL').fill('https://github.com/example/fixture');
      await page.getByRole('button',{name:'Registrar',exact:true}).click();
      await page.getByText('Cambio guardado.',{exact:true}).waitFor();
      const create = page.locator('details').filter({has:page.getByText('Registrar repositorio',{exact:true})});
      await create.locator('summary').click();
      await create.getByLabel('Nombre',{exact:true}).fill('Draft retained QA');
      await create.getByLabel('GitHub URL').fill('https://github.com/example/fixture');
      await create.getByLabel('Evaluación, dependencias y permisos').fill('Synthetic notes to preserve after a duplicate.');
      await create.getByRole('button',{name:'Registrar',exact:true}).click();
      await create.getByRole('alert').filter({hasText:'ya está registrado'}).waitFor();
      assert.equal(await create.getByLabel('Nombre',{exact:true}).inputValue(),'Draft retained QA');
      assert.equal(await create.getByLabel('Evaluación, dependencias y permisos').inputValue(),'Synthetic notes to preserve after a duplicate.');
      await create.getByLabel('GitHub URL').fill('https://github.com/example/fixture-retry');
      await create.getByRole('button',{name:'Registrar',exact:true}).click();
      await page.getByRole('heading',{name:'Draft retained QA',exact:true}).waitFor();
      await page.reload();
    }
    await page.getByRole('heading',{name:'Fixture repository'}).waitFor();
    await page.goto(origin+BASE+'/infrastructure');
    await page.getByRole('heading',{name:/Centro de conexiones|Connection Center/}).waitFor();
    await page.getByRole('heading',{name:'Cloudflare',exact:true}).waitFor();
    assert.equal(await page.getByRole('navigation',{name:/Operaciones de infraestructura|Infrastructure operations/}).getByRole('link').count(),3);
    assert.ok(await page.getByText(/Sin datos verificados|No verified data/).count() >= 1);
    for (const width of [320,375,390,430,768,1440]) {
      await page.setViewportSize({width,height:850});
      for (const section of ['','bridges','source','repositories','superpowers','infrastructure']) {
        await page.goto(origin+BASE+'/'+section);
        const overflow = await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
        assert.ok(overflow<=1, `${section} at ${width}px: ${overflow}px`);
        if (i===0 && process.env.EVIDENCE_DIR && [390,1440].includes(width)) {
          fs.mkdirSync(process.env.EVIDENCE_DIR,{recursive:true});
          await page.screenshot({path:`${process.env.EVIDENCE_DIR}/${section}-${width}.png`,fullPage:true,animations:'disabled'});
        }
      }
    }
    await context.close();
  }
  await db.query("insert into os_source_reviews(project_id,version_id,evidence,reviewed_by) values($1,$2,'Synthetic source review',$3)",[pid,version,owners[0]]);
  const releaseContext = await browser.newContext();
  await releaseContext.addCookies([{name:'sb-127-auth-token',value:cookie(owners[0]),url:origin},{name:'avalon-lang',value:'es',url:origin}]);
  const releasePage = await releaseContext.newPage();
  await releasePage.goto(origin+'/admin/workspace/library/'+pid+'?version='+version);
  await releasePage.getByLabel(/escribe PUBLICAR/).fill('PUBLICAR');
  await releasePage.getByRole('button',{name:/Registrar aprobación/}).click();
  await releasePage.getByRole('alert').filter({hasText:'Publicación bloqueada hasta verificar la continuidad'}).waitFor();
  await releasePage.getByRole('link',{name:'Revisar evidencia en Dev Bridge'}).click();
  await releasePage.getByRole('status').filter({hasText:'Pendiente de vincular al cliente'}).waitFor();
  assert.equal((await db.query("select id from os_project_publish_approvals where version_id=$1",[version])).rows.length,0);
  await db.query("insert into os_source_reviews(project_id,version_id,evidence,reviewed_by) values($1,$2,'Synthetic legacy source review',$3)",[legacy,legacyVersion,owners[0]]);
  await releasePage.goto(origin+'/admin/dev-bridge/products/'+legacy+'?version='+legacyVersion);
  await releasePage.getByText('Proyecto fuera del piloto.',{exact:false}).waitFor();
  await releasePage.goto(origin+'/admin/workspace/library/'+legacy+'?version='+legacyVersion);
  await releasePage.getByLabel(/escribe PUBLICAR/).fill('PUBLICAR');
  await releasePage.getByRole('button',{name:/Registrar aprobación/}).click();
  await releasePage.waitForURL(/ok=approved/);
  assert.equal((await db.query("select id from os_project_publish_approvals where version_id=$1",[legacyVersion])).rows.length,1);
  await releaseContext.close();

});
