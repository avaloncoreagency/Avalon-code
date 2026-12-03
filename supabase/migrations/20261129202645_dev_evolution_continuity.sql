-- Extend the existing token registry with one exclusive least-privilege profile.
alter table public.os_project_api_tokens
  add column source_project_id uuid,
  add column source_version_id uuid,
  add constraint os_project_api_tokens_source_version_fk
    foreign key (source_project_id, source_version_id) references public.os_project_versions(project_id,id) match full;

alter table public.os_project_api_tokens drop constraint os_project_api_tokens_scopes_check;
alter table public.os_project_api_tokens add constraint os_project_api_tokens_scopes_check check (
  (scopes <@ array['import:create','import:read','code:deliver','code:pull','code:integrate']::text[]
    and cardinality(scopes) between 1 and 5 and source_project_id is null)
  or (scopes = array['source:reference']::text[] and source_project_id is not null
    and expires_at <= created_at + interval '7 days')
);
grant select(source_project_id,source_version_id) on public.os_project_api_tokens to authenticated;

create table public.os_source_recoveries (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null,
  version_id uuid not null,
  archive_sha256 text not null check (archive_sha256 ~ '^[a-f0-9]{64}$'),
  backup_label text not null check (length(btrim(backup_label)) between 4 and 160),
  evidence text not null check (length(btrim(evidence)) between 12 and 2000),
  recorded_by uuid not null default auth.uid() references auth.users(id),
  recorded_at timestamptz not null default now(),
  foreign key(project_id,version_id) references public.os_project_versions(project_id,id),
  unique(version_id,archive_sha256)
);
create index os_source_recoveries_recent on public.os_source_recoveries(recorded_at desc);
create index os_source_recoveries_project on public.os_source_recoveries(project_id,version_id);
alter table public.os_source_recoveries enable row level security;
revoke all on public.os_source_recoveries from anon;
revoke all on public.os_source_recoveries from public, authenticated;
grant select, insert(project_id,version_id,archive_sha256,backup_label,evidence) on public.os_source_recoveries to authenticated;
create policy owners_read on public.os_source_recoveries for select to authenticated using ((select os_private.is_owner()));
create policy owners_record on public.os_source_recoveries for insert to authenticated with check (
  (select os_private.is_owner()) and exists (select 1 from public.os_project_versions v
    where v.id = os_source_recoveries.version_id and v.project_id = os_source_recoveries.project_id and v.sealed)
);

create trigger dev_catalog_audit after insert or update on public.os_dev_catalog
  for each row execute function os_private.audit();
create trigger source_recovery_audit after insert on public.os_source_recoveries
  for each row execute function os_private.audit();

-- The publishable connection conveys an opaque bearer hash. No file paths in
-- storage, file bytes, private notes, credentials or customer contact data.
create function public.os_bridge_api_source_reference(p_token_sha256 text,p_project uuid,p_version uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  token public.os_project_api_tokens;
  result jsonb;
begin
  select * into token from public.os_project_api_tokens
    where token_sha256=p_token_sha256 and scopes=array['source:reference']::text[]
      and revoked_at is null and expires_at>clock_timestamp()
      and source_project_id=p_project and source_version_id=p_version
    for update;
  if not found or not exists (select 1 from public.agency_memberships m where m.user_id=token.created_by and m.role='owner') then
    raise exception 'invalid_source_access' using errcode='28000';
  end if;
  if token.last_used_at >= clock_timestamp() - interval '5 seconds' then
    raise exception 'source_reference_rate_limited' using errcode='54000';
  end if;

  select jsonb_build_object(
    'schema_version',1,'project_id',p.id,'client_id',p.client_id,'name',p.name,'module',p.module,
    'version_id',v.id,'version_number',v.number,'framework',v.framework,'entry_path',v.entry_path,
    'manifest_digest',v.content_digest,'sealed_at',v.created_at,'reviewed_at',review.reviewed_at,
    'recovery_recorded_at',(select max(b.recorded_at) from public.os_source_recoveries b where b.version_id=v.id),
    'repository',case when c.id is null or ref.updated_at > token.created_at then null else jsonb_build_object(
      'slug',c.repository_slug,'branch',ref.branch,'commit_sha',ref.commit_sha,'path',ref.source_path,
      'visibility',ref.visibility,'access','unverified') end)
  into result
  from public.os_projects p join public.os_project_versions v on v.project_id=p.id and v.id=p_version
  left join public.os_source_reviews review on review.version_id=v.id
  left join public.os_project_source_refs ref on ref.project_id=p.id
  left join public.os_dev_catalog c on c.id=ref.repository_id
  where p.id=p_project and v.sealed;
  if result is null then raise exception 'invalid_source_access' using errcode='28000'; end if;
  update public.os_project_api_tokens set last_used_at=clock_timestamp() where id=token.id;
  insert into public.os_audit(table_name,record_id,project_id,operation,actor_id,summary)
    values ('os_project_api_tokens',token.id,p_project,'UPDATE',token.created_by,'Source handoff read by delegated token');
  return result;
end;
$$;
revoke all on function public.os_bridge_api_source_reference(text, uuid, uuid) from public, anon, authenticated;
grant execute on function public.os_bridge_api_source_reference(text, uuid, uuid) to anon, authenticated;

create policy source_token_requires_aal2 on public.os_project_api_tokens
  as restrictive for insert to authenticated with check (
    source_project_id is null or (auth.jwt()->>'aal'='aal2' and exists(
      select 1 from public.os_project_versions v where v.id=source_version_id and v.project_id=source_project_id and v.sealed
    ))
  );
