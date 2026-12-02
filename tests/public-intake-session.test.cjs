// Self-contained tests for the public anonymous Supabase client and production human gate.
// Run with: node --test tests/public-intake-session.test.cjs
const {test} = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const path = require("node:path");
function load(file, mocks) {
  const source = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022},
  }).outputText;
  const mod = {exports:{}};
  const req = id => {
    if (Object.hasOwn(mocks,id)) return mocks[id];
    throw Error("unexpected import: "+id);
  };
  new Function("require","module","exports",source)(req,mod,mod.exports);
  return mod.exports;
}
test("public intake uses publishable key without cookies or persisted sessions", async () => {
  const previous = [process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY];
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://synthetic-project.supabase.co";
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_synthetic_key";
  const calls={cookies:0,anon:[],ssr:[]};
  try {
    const mod=load("src/lib/supabase/server.ts",{
      "server-only":{},
      "@supabase/supabase-js":{createClient:(...args)=>{calls.anon.push(args);return {kind:"anonymous"};}},
      "@supabase/ssr":{createServerClient:(...args)=>{calls.ssr.push(args);return {kind:"ssr"};}},
      "next/headers":{cookies:async()=>{calls.cookies++;return {getAll:()=>[],set:()=>{}};}},
      "./cookies":{hardenSessionCookie:x=>x},
    });
    assert.equal((await mod.createClient({anonymous:true})).kind,"anonymous");
    assert.equal(calls.cookies,0,"public client must not load session cookies");
    assert.equal(calls.ssr.length,0);
    assert.equal(calls.anon.length,1);
    assert.equal(calls.anon[0][0],"https://synthetic-project.supabase.co");
    assert.equal(calls.anon[0][1],"sb_publishable_synthetic_key");
    assert.deepEqual(calls.anon[0][2].auth,{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false});
    assert.equal((await mod.createClient()).kind,"ssr","existing admin/staff client stays SSR");
    assert.equal(calls.cookies,1);
  } finally {
    const [url,key]=previous;
    if(url===undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL=url;
    if(key===undefined) delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    else process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=key;
  }
});
test("both public Server Actions force anon mode but existing admin actions are unaffected", () => {
  for (const file of ["src/app/quote-actions.ts","src/app/f/[slug]/actions.ts"]) {
    const body=fs.readFileSync(file,"utf8");
    assert.match(body,/await createClient\(\{ anonymous: true \}\)/,file);
    assert.doesNotMatch(body,/service_role|SUPABASE_SERVICE_ROLE_KEY/,file);
  }
});
test("production quote/funnel fail closed without Turnstile while owner login remains unchanged",async () => {
  const gate=load("src/lib/security/turnstile.ts",{"server-only":{}});
  const env={NODE_ENV:"production"};
  assert.equal(await gate.verifyHumanToken(null,"avalon_quote",{env}),"unavailable");
  assert.equal(await gate.verifyHumanToken(null,"avalon_funnel",{env}),"unavailable");
  assert.equal(await gate.verifyLoginHuman(null,{env}),"ok");
  assert.equal(await gate.verifyHumanToken(null,"avalon_quote",{env:{NODE_ENV:"test"}}),"ok");
  assert.equal(await gate.verifyHumanToken(null,"avalon_quote",{env:{NODE_ENV:"production",TURNSTILE_SITE_KEY:"site"}}),"unavailable");
});
