const {test}=require('node:test');
const assert=require('node:assert/strict');
const load=require('../scripts/creative-bridge/continuity-loader.cjs');
const {buildSourceHandoff}=load('src/lib/dev-mode/source-handoff.ts');
const base={
  project:{id:'p',name:'Synthetic project',module:'website',client_id:'client'},
  version:{id:'v',number:2,framework:'vite',entry_path:'index.html',source_tool:'manual',deployable:'build_required',file_count:5,total_bytes:100,created_at:'2026-01-01',unexpected:'NEVER_SERIALIZE'},
  versionState:'recorded',
  repository:{slug:'example/synthetic',visibility:'private',branch:'main',commit_sha:'a'.repeat(40),source_path:'site',credential:'NEVER_SERIALIZE'},
  repositoryState:'reported',
  review:{state:'recorded',recorded_at:'2026-01-01',evidence:'NEVER_SERIALIZE'},
  recovery:{state:'pending',recorded_at:null},
  secret:'NEVER_SERIALIZE'
};
const read=prompt=>JSON.parse(prompt.split('--- JSON CONTEXT ---\n')[1]);
test('handoff pins the exact source, excludes arbitrary fields and distinguishes Git access',()=>{
  for(const lang of ['es','en']){
    const prompt=buildSourceHandoff(base,lang), result=read(prompt);
    assert.equal(result.source_location,'/admin/workspace/library/p?version=v');
    assert.equal(result.source_version.id,'v');
    assert.equal(result.project_repository_reference.commit_sha,'a'.repeat(40));
    assert.equal(result.project_repository_reference.access_verified,false);
    assert.equal(result.project_repository_reference.version_match_verified,false);
    assert.equal(result.source_review.state,'recorded');
    assert.equal(result.independent_recovery.state,'pending');
    assert.ok(!prompt.includes('NEVER_SERIALIZE'));
  }
});
test('missing and unavailable source are never certified or substituted',()=>{
  for(const state of ['missing','unavailable']){
    const result=read(buildSourceHandoff({...base,version:null,versionState:state,repository:null,repositoryState:state,review:{state:'no_version',recorded_at:null},recovery:{state:'no_version',recorded_at:null}},'es'));
    assert.equal(result.source_location,'/admin/workspace/library/p');
    assert.equal(result.source_version,null);
    assert.equal(result.source_version_state,state);
    assert.equal(result.project_repository_reference,null);
  }
});
