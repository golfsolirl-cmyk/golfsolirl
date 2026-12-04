-- Clients can update their own profiles row (profiles_update_own only pins `role`).
-- `email` and `account_reference_id` are then treated as proof of identity:
--   * enquiries_select_own
--   * transfer_bookings_select_client (match on profiles.email)
--   * enquiry_payment_events_select_own_enquiry
--   * portal dashboard bootstrap (service role) reads those columns into filters
-- A signed-in client could set email to someone else's address, or account_reference_id
-- to their booking reference, and read that guest's enquiry, payment history, and
-- transfer rows (including the trip-pass token). A reference containing a comma could
-- also break a service-role `.or()` filter into `id.not.is.null`.
--
-- Freeze identity columns for ordinary authenticated updates. Service role, SQL editor
-- (no JWT), and admins keep write access. Enquiry / transfer reads compare the JWT
-- email, which the client cannot rewrite by editing profiles.

create or replace function public.profiles_lock_client_identity_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  jwt_role text;
  privileged boolean;
begin
  if tg_op <> 'UPDATE' then
    return new;
  end if;

  jwt_role := coalesce(
    nullif(current_setting('request.jwt.claim.role', true), ''),
    nullif(auth.jwt() ->> 'role', ''),
    nullif(auth.role(), '')
  );

  privileged :=
    auth.uid() is null
    or public.is_admin()
    or jwt_role in ('service_role', 'supabase_admin');

  if privileged then
    return new;
  end if;

  new.email := old.email;
  new.role := old.role;
  new.account_reference_id := old.account_reference_id;
  new.phone_e164 := old.phone_e164;
  new.portal_token := old.portal_token;
  new.portal_token_issued_at := old.portal_token_issued_at;
  new.portal_revoked_at := old.portal_revoked_at;
  new.portal_auth := old.portal_auth;
  return new;
end;
$$;

revoke all on function public.profiles_lock_client_identity_columns() from public, anon, authenticated;

drop trigger if exists tr_profiles_lock_client_identity on public.profiles;
create trigger tr_profiles_lock_client_identity
  before update on public.profiles
  for each row
  execute function public.profiles_lock_client_identity_columns();

drop policy if exists "enquiries_select_own" on public.enquiries;
create policy "enquiries_select_own"
  on public.enquiries for select
  to authenticated
  using (
    (
      btrim(coalesce(auth.jwt() ->> 'email', '')) <> ''
      and lower(btrim(coalesce(email, ''))) = lower(btrim(auth.jwt() ->> 'email'))
    )
    or (
      (select p.account_reference_id from public.profiles p where p.id = auth.uid()) is not null
      and reference_id = (select p.account_reference_id from public.profiles p where p.id = auth.uid())
    )
  );

drop policy if exists "transfer_bookings_select_client" on public.transfer_bookings;
create policy "transfer_bookings_select_client"
  on public.transfer_bookings for select
  to authenticated
  using (
    client_user_id = auth.uid()
    or (
      btrim(coalesce(auth.jwt() ->> 'email', '')) <> ''
      and btrim(coalesce(client_email, '')) <> ''
      and lower(btrim(client_email)) = lower(btrim(auth.jwt() ->> 'email'))
    )
  );

drop policy if exists "enquiry_payment_events_select_own_enquiry" on public.enquiry_payment_events;
create policy "enquiry_payment_events_select_own_enquiry"
  on public.enquiry_payment_events for select
  to authenticated
  using (
    exists (
      select 1
      from public.enquiries e
      where e.id = enquiry_payment_events.enquiry_id
        and (
          (
            btrim(coalesce(auth.jwt() ->> 'email', '')) <> ''
            and lower(btrim(coalesce(e.email, ''))) = lower(btrim(auth.jwt() ->> 'email'))
          )
          or (
            (select p.account_reference_id from public.profiles p where p.id = auth.uid()) is not null
            and e.reference_id = (select p.account_reference_id from public.profiles p where p.id = auth.uid())
          )
        )
    )
  );
