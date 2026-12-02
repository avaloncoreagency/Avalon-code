-- REVIEW ONLY / PHASE ENFORCE. Not safe until PREPARE and deployment acceptance.
-- Requires: active private token hash, Turnstile, restore evidence, positive/negative tests, owners approval.
begin;
do $$
begin
  if to_regprocedure('public.crm_public_intake(jsonb,text)') is null
     or to_regprocedure('public.crm_public_funnel_intake(jsonb,text)') is null then
    raise exception 'intake_wrapper_missing';
  end if;
  if not exists (select 1 from crm_private.intake_tokens where revoked_at is null) then
    raise exception 'intake_token_hash_missing';
  end if;
end $$;
revoke all on function public.crm_public_inquiry(jsonb) from public, anon, authenticated;
revoke all on function public.crm_growth_funnel_submit(jsonb) from public, anon, authenticated;
commit;
