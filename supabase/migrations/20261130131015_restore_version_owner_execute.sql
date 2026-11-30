-- Production drift: the restore function has an unnecessary direct anon grant.
-- Preserve the invoker body, project/version checks and owner role semantics.
do $$
begin
  if not exists (
    select 1 from pg_proc
    where oid = to_regprocedure('public.os_project_restore_version(uuid,text)')
      and not prosecdef
      and prosrc like '%os_private.is_owner()%'
      and has_function_privilege('authenticated', oid, 'EXECUTE')
  ) then
    raise exception 'Unexpected Project Bridge restore function or privileges';
  end if;
end;
$$;

revoke execute on function public.os_project_restore_version(uuid, text) from public, anon;
