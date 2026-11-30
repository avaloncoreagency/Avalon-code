-- Release integrity: a recorded termination cannot authorize a NEW sale or revision link.
-- "Without a recorded termination" means terminated_on IS NULL, even for a future date.
-- Keep the signed evidence, dates, previous links, sales and idempotent replays unchanged.
-- No DML, legal-policy activation, payment, e-mail, job or privilege expansion.
begin;

-- The old won-stage gate alone did not run for a subsequent sale on an already-Won lead.
-- Guard the sale row as well. A quote close inserts the sale first and binds its revision
-- afterwards in the SAME transaction, so the UPDATE check must enforce the seller's exact
-- revision even when a different non-terminated contract exists for the same lead.
create function crm_private.new_sale_contract_guard() returns trigger
language plpgsql volatile security invoker set search_path = '' as $$
declare required_lead uuid := new.lead_id; revision_lead uuid;
begin
  if tg_op = 'UPDATE' and (new.quote_version_id is null or new.quote_version_id is not distinct from old.quote_version_id) then
    return new;
  end if;
  -- Preserve the existing manual-sale policy: no lead and no quote means no contract gate.
  if new.lead_id is null and new.quote_version_id is null then return new; end if;
  if new.quote_version_id is not null then
    select q.lead_id into revision_lead from public.crm_quote_versions v
      join public.crm_quotes q on q.id = v.quote_id where v.id = new.quote_version_id;
    if not found or (new.lead_id is not null and new.lead_id is distinct from revision_lead) then
      raise exception 'quote_version_conflict' using errcode = '23514';
    end if;
    required_lead := revision_lead;
  end if;
  perform 1 from public.crm_contracts c
    where c.lead_id = required_lead and c.status = 'verified_signed' and c.terminated_on is null
      and (new.quote_version_id is null or crm_private.is_owner()
        or (c.verified_quote_revision = new.quote_version_id and c.verified_by is not null))
    order by c.verified_at desc, c.id limit 1 for share;
  if not found then
    raise exception 'won_requires_verified_contract' using errcode = '23514',
      hint = 'Usa un contrato firmado y verificado, sin terminación registrada.';
  end if;
  -- SHARE serializes a successful new operation with the existing termination RPC's
  -- contract-row UPDATE. No existing sale is revisited when its contract later terminates.
  return new;
end $$;
revoke all on function crm_private.new_sale_contract_guard() from public, anon, authenticated;
create trigger crm_sales_contract_gate before insert or update of quote_version_id on public.crm_sales
  for each row execute function crm_private.new_sale_contract_guard();

-- A fresh revision link must not claim that terminated evidence authorizes a new operation.
-- A termination may retain a PREVIOUS link; clearing or replaying that link is not a new link.
create function crm_private.contract_revision_termination_guard() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if new.verified_quote_revision is null or new.terminated_on is null then return new; end if;
  if tg_op = 'UPDATE' and new.verified_quote_revision is not distinct from old.verified_quote_revision then return new; end if;
  raise exception 'won_requires_verified_contract' using errcode = '23514',
    hint = 'Usa un contrato firmado y verificado, sin terminación registrada.';
end $$;
revoke all on function crm_private.contract_revision_termination_guard() from public, anon, authenticated;
create trigger crm_contracts_termination_link_guard before insert or update of verified_quote_revision on public.crm_contracts
  for each row execute function crm_private.contract_revision_termination_guard();

-- Preserve the existing transition rule; do not demote leads that were already won.
create or replace function crm_private.won_requires_contract() returns trigger
language plpgsql volatile security invoker set search_path = '' as $$
begin
  if (select s.kind from public.crm_stages s where s.id = new.stage_id) = 'won'
     and (tg_op = 'INSERT' or (select s.kind from public.crm_stages s where s.id = old.stage_id) is distinct from 'won') then
    perform 1 from public.crm_contracts c
      where c.lead_id = new.id and c.status = 'verified_signed' and c.terminated_on is null
      order by c.verified_at desc, c.id limit 1 for share;
    if not found then
      raise exception 'won_requires_verified_contract' using errcode = '23514',
        hint = 'Usa un contrato firmado y verificado, sin terminación registrada, antes de marcar el lead como ganado.';
    end if;
  end if;
  return new;
end $$;

-- Same scoped read model and ACL as commercial_authority; only the eligibility boolean changes.
create or replace function public.staff_seller_quote(p_quote uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('quote_id', q.id, 'quote_number', q.quote_number, 'lead_id', q.lead_id, 'company', l.company,
    'status', q.status, 'current_version', q.current_version, 'version', q.version, 'valid_until', q.valid_until,
    'content', v.content, 'content_sha256', v.content_sha256, 'model', v.model,
    'distribution_ready', q.status in ('approved','sent','accepted') and crm_private.quote_distribution_ready(v.id),
    'one_time_total', v.one_time_total, 'monthly_total', v.monthly_total, 'contract_status', l.contract_status,
    'contract_verified_for_revision', exists (select 1 from public.crm_contracts co where co.lead_id=q.lead_id and co.verified_quote_revision=v.id and co.status='verified_signed' and co.verified_by is not null and co.terminated_on is null),
    'sale_id', (select s.id from public.crm_sales s where s.quote_id = q.id and s.seller_id=auth.uid() and crm_private.seller_can('sales_history') limit 1),
    'closed', exists (select 1 from public.crm_sales s where s.quote_id=q.id),
    'events', coalesce((select jsonb_agg(jsonb_build_object('to', e.to_status, 'from', e.from_status, 'note', case when q.created_by=auth.uid() and e.actor_id=auth.uid() then e.note end,
        'at', e.created_at, 'version', e.version_no) order by e.created_at) from public.crm_quote_events e where e.quote_id = q.id), '[]'::jsonb))
  from public.crm_quotes q
  join public.crm_leads l on l.id = q.lead_id
  join public.crm_quote_versions v on v.quote_id = q.id and v.version_no = q.current_version
  where q.id = p_quote and crm_private.seller_owns_quote(q.id)
$$;

-- Rollback is a separately reviewed code change: drop only these two new triggers/functions
-- and restore the previous won gate/read model. Never delete or rewrite commercial records.
commit;
