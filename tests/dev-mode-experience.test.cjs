const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const pure = require('../scripts/creative-bridge/continuity-loader.cjs');
const registry = pure('src/lib/dev-mode/registry.ts');
const i18n = pure('src/lib/i18n.ts');

function load(path, mocks) {
  const output = ts.transpileModule(fs.readFileSync(path,'utf8'), { reportDiagnostics:true, compilerOptions:{ module:ts.ModuleKind.CommonJS, target:ts.ScriptTarget.ES2022, jsx:ts.JsxEmit.ReactJSX, esModuleInterop:true } });
  assert.deepEqual(output.diagnostics?.filter(item => item.category === ts.DiagnosticCategory.Error),[],`Syntax error in ${path}`);
  const js = output.outputText;
  const mod = { exports:{} };
  new Function('require','module','exports',js)(name => {
    if (Object.hasOwn(mocks,name)) return mocks[name];
    if (name === 'react/jsx-runtime' || name === 'react') return require(name);
    throw new Error(`Unexpected dependency: ${name}`);
  },mod,mod.exports);
  return mod.exports;
}
const Link = ({ children, ...props }) => React.createElement('a',props,children);

test('Dev Mode counts source reviews by their real primary key and separates zero from read failure', async () => {
  for (const [count,error] of [[0,null],[2,null],[null,{code:'unavailable'}]]) {
    let reads = 0;
    const supabase = {from:table => {
      assert.equal(table,'os_source_reviews');
      return {select:(column,options) => {
        assert.equal(column,'version_id');
        assert.deepEqual(options,{count:'exact'});
        return {range:async (from,to) => { assert.deepEqual([from,to],[0,0]); reads++; return {count,error}; }};
      }};
    }};
    const {default:Dashboard} = load('src/app/admin/settings/dev-mode/page.tsx', {
      'next/link':Link, '@/lib/auth/session':{requireOwner:async () => ({supabase})},
      '@/lib/dev-bridge/runtime':{snapshot:async () => null}, '@/lib/dev-bridge/core':{freshness:() => assert.fail('No provider snapshot')},
      '@/lib/os/data':{countRows:async (_db,table) => {assert.ok(['os_projects','os_dev_catalog'].includes(table)); return {count:1,error:null};}},
      '@/lib/dev-mode/registry':registry, '@/lib/i18n-server':{getLang:async () => 'en'}, '@/lib/i18n':i18n,
      './recorded-activity':{loadRecordedActivity:async () => [],RecordedActivity:() => null}, './dev-mode.module.css':{},
    });
    const html = renderToStaticMarkup(await Dashboard());
    const card = html.split('<h2>Source-reviewed versions</h2>')[1].split('</section>')[0];
    assert.equal(reads,1);
    if (error) { assert.match(card,/N\/D/); assert.match(card,/This total could not be read/); }
    else { assert.ok(card.includes(`<p>${count}</p>`)); assert.doesNotMatch(card,/N\/D|could not be read/); }
  }
});

test('Dev Mode navigation keeps legacy bridge and ledger routes inside Bridges without prefix collisions', () => {
  const cases = [
    [registry.DEV_MODE,'overview'], [registry.DEV_MODE+'/','overview'],
    [registry.DEV_MODE+'/source','source'], [registry.DEV_MODE+'/repositories','repositories'],
    ['/admin/dev-bridge','bridges'], ['/admin/dev-bridge/ledger','bridges'],
    ['/admin/dev-bridge-other',null], [registry.DEV_MODE+'/source-other',null], ['/admin/settings',null],
  ];
  for (const [path, expected] of cases) {
    assert.equal(registry.devModeSection(path),expected,path);
    const { DevModeNavigation } = load('src/app/admin/settings/dev-mode/navigation.tsx', {
      'next/link':Link, 'next/navigation':{ usePathname:() => path },
      '@/lib/dev-mode/registry':registry, '@/lib/i18n':i18n, './dev-mode.module.css':{},
    });
    const html = renderToStaticMarkup(React.createElement(DevModeNavigation,{lang:'es'}));
    assert.equal((html.match(/aria-current="page"/g) ?? []).length,expected ? 1 : 0);
    if (expected) assert.ok(html.includes(`href="${expected === 'overview' ? registry.DEV_MODE : registry.DEV_MODE+'/'+expected}" aria-current="page"`));
  }
});

function catalogAction(options = {}) {
  const writes = [];
  let owners = 0;
  const action = load('src/app/admin/settings/dev-mode/actions.ts', {
    '@/lib/dev-mode/registry':registry,
    '@/lib/os/domain':{ isUuid:value => /^[0-9a-f-]{36}$/.test(value ?? '') },
    '@/lib/os/actions':{
      field:(form,key) => typeof form.get(key) === 'string' ? form.get(key) : '',
      uuidField:(form,key) => /^[0-9a-f-]{36}$/.test(form.get(key) ?? '') ? form.get(key) : null,
      back:(path,params) => { throw Object.assign(new Error('redirect'),{ path,params }); },
      ownerForAction:async () => {
        owners++;
        if (options.denied) throw new Error('owner_required');
        return { supabase:{ from:table => {
          assert.equal(table,'os_dev_catalog');
          const operation = { eq:() => operation, select:() => operation, single:async () => {
            if (options.throws) throw new Error('network');
            return { error:options.error ?? null, data:options.empty ? null : {id:'00000000-0000-4000-8000-000000000001'} };
          } };
          return { insert:values => { writes.push(values); return operation; }, update:values => { writes.push(values); return operation; } };
        } } };
      },
    },
  });
  return { save:action.saveEntry, writes, owners:() => owners };
}
function entry(patch = {}) {
  const values = { kind:'repository', name:'Synthetic repository', state:'discovered', ownership:'external', url:'https://github.com/example/fixture', ...patch };
  const form = new FormData();
  for (const [key,value] of Object.entries(values)) form.set(key,value);
  return form;
}

test('approval validation returns recoverable form errors before any write and matches repository evidence requirements', async () => {
  for (const missing of ['version_ref','license','evidence']) {
    const api = catalogAction();
    assert.deepEqual(await api.save({},entry({state:'approved',version_ref:'v1',license:'MIT',evidence:'Synthetic review', [missing]:' '})),{error:'approval'});
    assert.equal(api.writes.length,0);
    assert.equal(api.owners(),1);
  }
  const api = catalogAction();
  assert.deepEqual(await api.save({},entry({kind:'skill',state:'approved',evidence:'short'})),{error:'approval'});
  assert.equal(api.writes.length,0);
});

test('catalog rechecks owner access and rejects malformed updates without writing', async () => {
  const denied = catalogAction({denied:true});
  await assert.rejects(denied.save({},entry()),/owner_required/);
  assert.equal(denied.writes.length,0);
  for (const patch of [{id:'not-a-uuid'}, {name:'x'.repeat(121)}, {id:'00000000-0000-4000-8000-000000000001',ownership:'other'}, {evidence:'x'.repeat(2001)}]) {
    const api = catalogAction();
    assert.deepEqual(await api.save({},entry(patch)),{error:'invalid'});
    assert.equal(api.writes.length,0);
  }
});

test('duplicate, rejected, unconfirmed and thrown saves return errors without redirecting away from the draft', async () => {
  for (const [options, expected] of [[{error:{code:'23505'}},'duplicate'],[{error:{code:'42501'}},'save'],[{empty:true},'save'],[{throws:true},'save']]) {
    const api = catalogAction(options);
    assert.deepEqual(await api.save({},entry()),{error:expected});
    assert.equal(api.writes.length,1);
  }
});

test('confirmed catalog saves redirect only after recording supplied review metadata', async () => {
  const api = catalogAction();
  await assert.rejects(api.save({},entry({state:'approved',version_ref:'exact-version',license:'MIT',evidence:'Synthetic review'})),error => {
    assert.equal(error.path,registry.DEV_MODE+'/repositories');
    assert.deepEqual(error.params,{ok:'saved'});
    return true;
  });
  assert.equal(api.writes.length,1);
  assert.equal(api.writes[0].evidence,'Synthetic review');
  assert.equal(api.writes[0].repository_slug,'example/fixture');
});

function clientEntry(saveEntry) {
  let execute;
  const effects = [];
  const { EntryForm } = load('src/app/admin/settings/dev-mode/entry-form.tsx', {
    react:{
      useState:initial => [initial,() => {}], useRef:value => ({current:value}), useId:() => 'entry-hint',
      useEffect:effect => effects.push(effect),
      useActionState:(action,state) => { execute = action; return [state,action,false]; },
    },
    'next/navigation':{ unstable_rethrow:error => { if (error.digest?.startsWith('NEXT_REDIRECT')) throw error; } },
    '@/lib/i18n':i18n, '@/lib/dev-mode/registry':registry, './actions':{saveEntry}, './dev-mode.module.css':{},
  });
  const form = EntryForm({lang:'en',kind:'skill',row:{id:'qa-skill',name:'Retained draft',notes:'Synthetic notes',state:'discovered'}});
  effects.forEach(effect => effect());
  return { form, execute, effects };
}

test('client catalog form turns transport failure into a recoverable error while preserving framework redirects', async () => {
  const offline = clientEntry(async () => { throw new TypeError('Failed to fetch'); });
  assert.deepEqual(await offline.execute({},entry({kind:'skill'})),{error:'save'});
  const html = renderToStaticMarkup(offline.form);
  assert.match(html,/value="Retained draft"/);
  assert.match(html,/Synthetic notes/);
  const redirect = Object.assign(new Error('redirect'),{digest:'NEXT_REDIRECT;replace;/admin/settings/dev-mode/superpowers;303;'});
  const redirected = clientEntry(async () => { throw redirect; });
  await assert.rejects(redirected.execute({},entry({kind:'skill'})),error => error === redirect);
});

test('client catalog form rejects a second submission before pending state rerenders', () => {
  const client = clientEntry(async () => ({}));
  let prevented = 0;
  const event = {preventDefault:() => prevented++};
  client.form.props.onSubmit(event);
  assert.equal(prevented,0);
  client.form.props.onSubmit(event);
  assert.equal(prevented,1);
  client.effects.forEach(effect => effect());
  client.form.props.onSubmit(event);
  assert.equal(prevented,1,'a completed form may be submitted again');
});

test('repository catalog remains reachable after more than 300 unrelated resources and paginates its own records', async () => {
  const all = [
    ...Array.from({length:350},(_,i) => ({id:'skill-'+i,kind:'skill',name:'A skill '+i,state:'discovered'})),
    ...Array.from({length:31},(_,i) => ({id:'repo-'+i,kind:'repository',name:'Z repository '+i,state:'discovered',repository_slug:'example/repo'+i,ownership:'external'})),
  ];
  const calls = [];
  const db = { from:table => {
    assert.equal(table,'os_dev_catalog');
    let rows = all, start = 0, end = Infinity;
    const query = {
      select:() => query,
      in:(key,values) => { calls.push(['in',key,values]); rows = rows.filter(row => values.includes(row[key])); return query; },
      order:() => query,
      range:(a,b) => { calls.push(['range',a,b]); start = a; end = b+1; return query; },
      then:resolve => Promise.resolve({data:rows.slice(start,end),count:rows.length,error:null}).then(resolve),
    };
    return query;
  } };
  const { Catalog } = load('src/app/admin/settings/dev-mode/catalog.tsx', {
    'next/link':Link, '@/lib/i18n':i18n, '@/lib/dev-mode/registry':registry,
    './actions':{saveRelationship:async () => {}}, './entry-form':{EntryForm:() => null}, './dev-mode.module.css':{},
  });
  const html = renderToStaticMarkup(await Catalog({lang:'en',repositories:true,query:{},db}));
  assert.match(html,/Z repository 0/);
  assert.doesNotMatch(html,/A skill/);
  assert.match(html,/31 entries/);
  assert.match(html,/page=1/);
  assert.deepEqual(calls[0],['in','kind',['repository']]);
  const second = renderToStaticMarkup(await Catalog({lang:'en',repositories:true,query:{page:'1'},db}));
  assert.match(second,/Z repository 30/);
  assert.doesNotMatch(second,/>Next</);
});

test('relationship labels beyond the option list are read directly and unavailable names never render raw IDs', async () => {
  const source = '00000000-0000-4000-8000-000000000011', target = '00000000-0000-4000-8000-000000000012';
  for (const unavailable of [false,true]) {
    let directed = 0;
    const db = {from:table => {
      let selection = '', values;
      const query = {
        select:fields => {selection = fields; return query;},
        in:(key,items) => {if (key === 'id') values = items; return query;},
        neq:() => query, order:() => query, range:() => query, limit:() => query,
        then:resolve => {
          if (table === 'os_dev_catalog_links') return Promise.resolve({data:[{from_id:source,to_id:target}],count:1,error:null}).then(resolve);
          if (selection === 'id,name') {
            directed++;
            assert.deepEqual(values,[target]);
            return Promise.resolve({data:unavailable?null:[{id:target,name:'Archived reviewed repository'}],error:unavailable?{code:'unavailable'}:null}).then(resolve);
          }
          const data = selection === 'id,kind,name,state' ? [] : [{id:source,kind:'skill',name:'Synthetic skill',state:'discovered'}];
          return Promise.resolve({data,count:data.length,error:null}).then(resolve);
        },
      };
      return query;
    }};
    const { Catalog } = load('src/app/admin/settings/dev-mode/catalog.tsx', {
      'next/link':Link, '@/lib/i18n':i18n, '@/lib/dev-mode/registry':registry,
      './actions':{saveRelationship:async () => {}}, './entry-form':{EntryForm:() => null}, './dev-mode.module.css':{},
    });
    const html = renderToStaticMarkup(await Catalog({lang:'en',repositories:false,query:{},db}));
    assert.equal(directed,1);
    assert.ok(!html.includes(`<span>${target}</span>`));
    if (unavailable) {
      assert.match(html,/Linked resource \(name unavailable\)/);
      assert.match(html,/value="remove" disabled=""/);
    } else assert.match(html,/Archived reviewed repository/);
  }
});

test('recorded activity separates read failures from an empty ledger and does not claim live presence', () => {
  const { RecordedActivity } = load('src/app/admin/settings/dev-mode/recorded-activity.tsx', {
    'next/link':Link, '@/lib/i18n':i18n, '@/lib/identity/owners':{OWNER_NAMES:{miguel:'Miguel Hobaica',samuel:'Samuel Muñoz'}}, './dev-mode.module.css':{},
  });
  for (const failure of [false,true]) {
    const rows = ['miguel','samuel'].map(owner => ({owner,sessions:{data:[],count:0,error:failure?{}:null},event:{data:null,error:failure?{}:null}}));
    const html = renderToStaticMarkup(React.createElement(RecordedActivity,{lang:'es',rows}));
    assert.match(html,/no demuestra una conexión actual/);
    if (failure) {
      assert.match(html,/No se pudieron consultar las sesiones/);
      assert.doesNotMatch(html,/Sin eventos registrados|0 sesiones abiertas/);
    } else {
      assert.match(html,/Sin eventos registrados/);
      assert.match(html,/Miguel Hobaica/);
      assert.match(html,/Samuel Muñoz/);
    }
  }
});
