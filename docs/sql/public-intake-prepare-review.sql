-- REVIEW ONLY / PHASE PREPARE. No product DB modification was performed by this file.
-- Keep the two legacy public entrypoints callable until the gated app is VERIFIED.
-- Prerequisites: isolated preview, verified backup and owner-approved rollout.
begin;

create table if not exists crm_private.intake_tokens (
  token_sha256 text primary key check (token_sha256 ~ '^[0-9a-f]{64}$'),
  label text not null default '' check (length(label) <= 80),
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);
revoke all on crm_private.intake_tokens from public, anon, authenticated;

create or replace function crm_private.intake_token_valid(p_token text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(length(p_token) between 32 and 256, false) and exists (
    select 1 from crm_private.intake_tokens t
    where t.token_sha256 = encode(sha256(convert_to(p_token, 'UTF8')), 'hex') and t.revoked_at is null)
$$;
revoke all on function crm_private.intake_token_valid(text) from public, anon, authenticated;

create or replace function public.crm_public_intake(request jsonb, p_token text) returns text
language plpgsql security definer set search_path = '' as $$
begin
  if not crm_private.intake_token_valid(p_token) then return 'unavailable'; end if;
  return public.crm_public_inquiry(request);
end $$;

create or replace function public.crm_public_funnel_intake(request jsonb, p_token text) returns text
language plpgsql security definer set search_path = '' as $$
begin
  if not crm_private.intake_token_valid(p_token) then return 'unavailable'; end if;
  return public.crm_growth_funnel_submit(request);
end $$;

revoke all on function public.crm_public_intake(jsonb, text) from public, authenticated;
revoke all on function public.crm_public_funnel_intake(jsonb, text) from public, authenticated;
grant execute on function public.crm_public_intake(jsonb, text) to anon;
grant execute on function public.crm_public_funnel_intake(jsonb, text) to anon;



-- Register the server token (run separately, with the real value hashed OUTSIDE this repository):
--   insert into crm_private.intake_tokens(token_sha256, label) values ('<sha256 hex of AVALON_INTAKE_TOKEN>', 'vercel-production-2026-11');

commit;
