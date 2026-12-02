const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const read = name => fs.readFileSync(name, 'utf8');
const withoutComments = s => s.split('\n').filter(line => !line.trimStart().startsWith('--')).join('\n');
const prepare = withoutComments(read('docs/sql/public-intake-prepare-review.sql'));
const enforce = withoutComments(read('docs/sql/public-intake-enforce-review.sql'));
test('PREPARE creates protected wrappers without retiring legacy RPCs', () => {
 assert.ok(prepare.includes('create table if not exists crm_private.intake_tokens'));
 assert.ok(prepare.includes('if not crm_private.intake_token_valid(p_token)'));
 assert.ok(prepare.includes('grant execute on function public.crm_public_intake(jsonb, text) to anon'));
 assert.ok(prepare.includes('grant execute on function public.crm_public_funnel_intake(jsonb, text) to anon'));
 assert.ok(!prepare.includes('revoke all on function public.crm_public_inquiry(jsonb)'));
 assert.ok(!prepare.includes('revoke all on function public.crm_growth_funnel_submit(jsonb)'));
});
test('ENFORCE has rollout prerequisites and two exact revocations only', () => {
 assert.ok(enforce.includes('intake_wrapper_missing'));
 assert.ok(enforce.includes('intake_token_hash_missing'));
 assert.ok(enforce.includes('revoke all on function public.crm_public_inquiry(jsonb) from public, anon, authenticated'));
 assert.ok(enforce.includes('revoke all on function public.crm_growth_funnel_submit(jsonb) from public, anon, authenticated'));
 assert.ok(!enforce.includes('drop table'));
 assert.ok(!enforce.includes('truncate'));
});
test('release guide blocks premature activation', () => {
 const guide = read('docs/security/PUBLIC_INTAKE_STAGED_RUNBOOK_20261202.md');
 assert.ok(guide.includes('No reabrir automáticamente'));
 assert.ok(guide.includes('con y sin sesión'));
 assert.ok(guide.includes('restaurar una copia real'));
});
