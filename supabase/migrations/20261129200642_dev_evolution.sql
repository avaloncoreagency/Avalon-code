create table public.os_dev_catalog (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('repository','superpower','skill')),
  name text not null check (length(btrim(name)) between 1 and 120),
  repository_slug text check (repository_slug ~ '^[a-z0-9_-]{1,39}/[a-z0-9_.-]{1,100}$' and repository_slug !~ '/\.{1,2}$'),
  category text check (category in ('vision','voice','automation','memory','builder','guardian','hunter','creative')),
  ownership text check (ownership in ('avalon','external')),
  state text not null default 'discovered' check (state in ('discovered','evaluating','approved','blocked','archived')),
  version_ref text not null default '' check (length(version_ref) <= 160),
  license text not null default '' check (length(license) <= 160),
  notes text not null default '' check (length(notes) <= 4000),
  evidence text not null default '' check (length(evidence) <= 2000),
  updated_by uuid not null default auth.uid() references auth.users(id),
  updated_at timestamptz not null default now(),
  unique (id, kind),
  unique (repository_slug),
  check ((kind = 'repository') = (repository_slug is not null and ownership is not null)),
  check ((kind = 'superpower') = (category is not null)),
  check (state <> 'approved' or (length(btrim(evidence)) >= 8 and
    (kind <> 'repository' or (length(btrim(license)) > 0 and length(btrim(version_ref)) > 0))))
);

create table public.os_dev_catalog_links (
  from_id uuid not null,
  from_kind text not null,
  to_id uuid not null,
  to_kind text not null,
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  primary key (from_id, to_id),
  foreign key (from_id, from_kind) references public.os_dev_catalog(id, kind),
  foreign key (to_id, to_kind) references public.os_dev_catalog(id, kind),
  check ((from_kind = 'superpower' and to_kind in ('skill','repository'))
      or (from_kind = 'skill' and to_kind = 'repository'))
);
create index os_dev_catalog_links_target on public.os_dev_catalog_links(to_id, to_kind);

create unique index os_project_versions_project_version on public.os_project_versions(project_id, id);
create table public.os_source_reviews (
  project_id uuid not null,
  version_id uuid primary key,
  evidence text not null check (length(btrim(evidence)) between 12 and 2000),
  reviewed_by uuid not null default auth.uid() references auth.users(id),
  reviewed_at timestamptz not null default now(),
  foreign key (project_id, version_id) references public.os_project_versions(project_id, id)
);

alter table public.os_dev_catalog enable row level security;
alter table public.os_dev_catalog_links enable row level security;
alter table public.os_source_reviews enable row level security;
revoke all on public.os_dev_catalog from anon;
revoke all on public.os_dev_catalog from public, authenticated;
revoke all on public.os_dev_catalog_links from anon;
revoke all on public.os_dev_catalog_links from public, authenticated;
revoke all on public.os_source_reviews from anon;
revoke all on public.os_source_reviews from public, authenticated;
grant select on public.os_dev_catalog, public.os_dev_catalog_links, public.os_source_reviews to authenticated;
grant insert (kind,name,repository_slug,category,ownership,state,version_ref,license,notes,evidence),
  update (name,ownership,state,version_ref,license,notes,evidence) on public.os_dev_catalog to authenticated;
grant insert (from_id,from_kind,to_id,to_kind), delete on public.os_dev_catalog_links to authenticated;
grant insert (project_id,version_id,evidence) on public.os_source_reviews to authenticated;

create policy owner_read on public.os_dev_catalog for select to authenticated using ((select os_private.is_owner()));
create policy owner_insert on public.os_dev_catalog for insert to authenticated with check ((select os_private.is_owner()));
create policy owner_update on public.os_dev_catalog for update to authenticated using ((select os_private.is_owner())) with check ((select os_private.is_owner()));
create policy owner_read on public.os_dev_catalog_links for select to authenticated using ((select os_private.is_owner()));
create policy owner_insert on public.os_dev_catalog_links for insert to authenticated with check ((select os_private.is_owner()));
create policy owner_delete on public.os_dev_catalog_links for delete to authenticated using ((select os_private.is_owner()));
create policy owner_read on public.os_source_reviews for select to authenticated using ((select os_private.is_owner()));
create policy owner_insert on public.os_source_reviews for insert to authenticated with check (
  (select os_private.is_owner()) and exists (
    select 1 from public.os_project_versions v
    where v.id = os_source_reviews.version_id and v.project_id = os_source_reviews.project_id and v.sealed
  )
);

create function os_private.dev_catalog_stamp() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_by := auth.uid();
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function os_private.dev_catalog_stamp() from public, anon, authenticated;
create trigger dev_catalog_stamp before update on public.os_dev_catalog
for each row execute function os_private.dev_catalog_stamp();

create function os_private.require_source_review() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from public.os_source_reviews r
    where r.project_id = new.project_id and r.version_id = new.version_id) then
    raise exception 'source_review_required' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function os_private.require_source_review() from public, anon, authenticated;
create trigger a_require_source_review before insert on public.os_project_publish_approvals
for each row execute function os_private.require_source_review();
create trigger a_require_source_review before insert on public.os_project_deployments
for each row execute function os_private.require_source_review();

create view public.os_latest_project_sources with (security_invoker = true) as
select distinct on (v.project_id) v.project_id, v.id, v.number, v.framework, v.entry_path,
  r.reviewed_at
from public.os_project_versions v
left join public.os_source_reviews r on r.version_id = v.id
where v.sealed
order by v.project_id, v.number desc;
revoke all on public.os_latest_project_sources from public, anon, authenticated;
grant select on public.os_latest_project_sources to authenticated;

create table public.os_project_source_refs (
  project_id uuid primary key references public.os_projects(id),
  repository_id uuid not null,
  repository_kind text generated always as ('repository'::text) stored,
  visibility text not null check (visibility in ('private','public','unknown')),
  branch text not null check (length(btrim(branch)) between 1 and 160),
  commit_sha text not null check (commit_sha ~ '^[a-f0-9]{40}$'),
  source_path text not null check (length(source_path) <= 240 and source_path !~ '(^/|(^|/)\.\.(/|$)|[[:cntrl:]])'),
  next_step text not null default '' check (length(next_step) <= 1000),
  updated_by uuid not null default auth.uid() references auth.users(id),
  updated_at timestamptz not null default now(),
  foreign key (repository_id, repository_kind) references public.os_dev_catalog(id, kind)
);
create index os_project_source_refs_repository on public.os_project_source_refs(repository_id, repository_kind);
alter table public.os_project_source_refs enable row level security;
revoke all on public.os_project_source_refs from anon;
revoke all on public.os_project_source_refs from public, authenticated;
grant select on public.os_project_source_refs to authenticated;
grant insert (project_id,repository_id,visibility,branch,commit_sha,source_path,next_step),
  update (project_id,repository_id,visibility,branch,commit_sha,source_path,next_step) on public.os_project_source_refs to authenticated;
create policy owner_read on public.os_project_source_refs for select to authenticated using ((select os_private.is_owner()));
create policy owner_insert on public.os_project_source_refs for insert to authenticated with check ((select os_private.is_owner()));
create policy owner_update on public.os_project_source_refs for update to authenticated using ((select os_private.is_owner())) with check ((select os_private.is_owner()));
create function os_private.stamp_source_ref() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.project_id is distinct from old.project_id then
    raise exception 'project_id_immutable' using errcode = '23514';
  end if;
  new.updated_by := auth.uid();
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function os_private.stamp_source_ref() from public, anon, authenticated;
create trigger stamp_source_ref before update on public.os_project_source_refs
for each row execute function os_private.stamp_source_ref();
