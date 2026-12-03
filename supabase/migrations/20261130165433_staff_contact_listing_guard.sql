-- Review-only staff offboarding integrity fix. Apply first to an isolated database.
-- A delayed setStaffAccess() contact upsert must not undo staff_contact_revoke().
-- No Auth identity, membership, access grant, owner policy or table privilege changes.
begin;

create function crm_private.staff_contact_listing_guard() returns trigger
language plpgsql volatile security invoker set search_path = '' as $$
declare target_active boolean;
begin
  -- UPDATE is serialized on the existing contact row. Moving it to another identity
  -- would evade that row's revocation lock; a different contact must use INSERT.
  if tg_op = 'UPDATE' and new.user_id is distinct from old.user_id then
    raise exception 'staff_contact_identity_immutable' using errcode = '42501';
  end if;
  if not new.is_listed then return new; end if;

  -- The TARGET's trusted membership matters, not the owner's role issuing the write.
  -- The existing owner lookup handles membership RLS; the direct read also preserves
  -- owners when a privileged maintenance transaction has no JWT identity.
  if exists (select 1 from public.agency_memberships m where m.user_id = new.user_id and m.role = 'owner')
      or crm_private.calendar_owner_exists(new.user_id) then
    return new;
  end if;
  if not crm_private.is_operator(new.user_id) then
    new.is_listed := false;
    return new;
  end if;

  if tg_op = 'INSERT' then
    -- BEFORE INSERT runs before ON CONFLICT locks a contact, including an upsert.
    -- SHARE conflicts with the non-key access UPDATE used for revocation. Both paths
    -- lock access -> contact, and the lock covers the previously absent-contact case.
    -- If no access row exists, fail closed; never create or activate one here.
    select a.active into target_active from public.staff_portal_access a
      where a.user_id = new.user_id for share;
  else
    -- UPDATE already holds this contact's row lock. Taking an access lock here would
    -- invert staff_contact_revoke's access -> contact order and cause a deadlock.
    -- If removal committed first, this VOLATILE function sees its fresh state under
    -- READ COMMITTED after any row wait. If this write won, the removal trigger waits
    -- for this contact and writes false afterwards. Revocation itself writes false
    -- and exits above without taking another lock. Do not mark this function STABLE.
    select a.active into target_active from public.staff_portal_access a
      where a.user_id = new.user_id;
  end if;
  new.is_listed := coalesce(target_active, false);
  return new;
end $$;
revoke all on function crm_private.staff_contact_listing_guard() from public, anon, authenticated;
create trigger staff_contact_listing_guard before insert or update on public.staff_contacts
  for each row execute function crm_private.staff_contact_listing_guard();

-- Repair only stale directory flags already left by the old two-request write.
-- Both owners remain listed as before; no account or permission is reactivated.
update public.staff_contacts c set is_listed = false
where c.is_listed and not exists (
  select 1 from public.agency_memberships m where m.user_id = c.user_id and (
    m.role = 'owner' or (m.role = 'operator' and exists (
      select 1 from public.staff_portal_access a where a.user_id = m.user_id and a.active
    ))
  )
);

-- Locks and both triggers roll back with their transaction. The normal application
-- writes one employee per request. Arbitrary multi-employee maintenance transactions
-- must still use a consistent UUID order and retry PostgreSQL deadlock/serialization
-- failures; this is not a blanket guarantee for every possible bulk lock order.
-- Review-only rollback: drop this trigger and function, retaining the historical
-- staff_contact_revoke trigger. Do not automatically relist contacts hidden above.
-- PostgreSQL trigger order: https://www.postgresql.org/docs/16/trigger-definition.html
-- Row-lock modes/order: https://www.postgresql.org/docs/16/explicit-locking.html
commit;
