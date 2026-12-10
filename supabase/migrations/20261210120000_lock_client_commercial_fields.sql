-- Guests can update their own package_builds and interest tickets.
-- Staff prices were stored on those rows with no freeze, so a signed-in guest could
-- replace adminQuote / admin_quote_eur. The next quote publish then charged that amount,
-- and a swapped enquiryReferenceId could publish it onto another guest's transfer.

-- ---------------------------------------------------------------------------
-- Interest tickets: read timestamps + close only. Quote columns stay staff-only.
-- Message inserts still flip status via the existing AFTER INSERT trigger.
-- ---------------------------------------------------------------------------
create or replace function public.portal_interest_ticket_message_after_ins()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform set_config('gsol.interest_ticket_status_sync', '1', true);
  update public.portal_interest_tickets
  set
    updated_at = now(),
    status = case
      when new.author_kind = 'admin' then 'answered'
      else 'open'
    end
  where id = new.ticket_id;
  return new;
end;
$$;

revoke all on function public.portal_interest_ticket_message_after_ins() from public, anon, authenticated;

create or replace function public.portal_interest_tickets_client_update_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  privileged boolean :=
    public.is_admin()
    or coalesce(auth.role(), '') = 'service_role'
    or coalesce(nullif(current_setting('request.jwt.claim.role', true), ''), '') = 'service_role'
    or coalesce((auth.jwt() ->> 'role'), '') = 'service_role'
    or auth.uid() is null;
  status_sync boolean := coalesce(current_setting('gsol.interest_ticket_status_sync', true), '') = '1';
begin
  if privileged then
    return new;
  end if;

  if auth.uid() is distinct from old.owner_id then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  if new.id is distinct from old.id
     or new.owner_id is distinct from old.owner_id
     or new.category is distinct from old.category
     or new.created_at is distinct from old.created_at
     or new.admin_quote_eur is distinct from old.admin_quote_eur
     or new.client_quote_eur is distinct from old.client_quote_eur
     or new.price_sent_at is distinct from old.price_sent_at
     or new.customer_accepted_at is distinct from old.customer_accepted_at
     or new.accepted_amount_eur is distinct from old.accepted_amount_eur
     or new.payment_reminder_sent_at is distinct from old.payment_reminder_sent_at
     or new.price_paid_at is distinct from old.price_paid_at
     or new.price_paid_by is distinct from old.price_paid_by
     or new.price_cancelled_at is distinct from old.price_cancelled_at
     or new.price_offer_status is distinct from old.price_offer_status
  then
    raise exception 'Clients may only update read timestamps or close their own interest tickets'
      using errcode = '42501';
  end if;

  if status_sync then
    if new.status is distinct from old.status
       and new.status is distinct from 'open'
       and new.status is distinct from 'answered'
    then
      raise exception 'Clients may only update read timestamps or close their own interest tickets'
        using errcode = '42501';
    end if;
    return new;
  end if;

  if new.status is distinct from old.status and new.status is distinct from 'closed' then
    raise exception 'Clients may only update read timestamps or close their own interest tickets'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke all on function public.portal_interest_tickets_client_update_guard() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- package_builds: guests may edit their trip workspace, not the staff quote.
-- ---------------------------------------------------------------------------
create or replace function public.package_builds_client_commercial_lock()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  privileged boolean :=
    public.is_admin()
    or coalesce(auth.role(), '') = 'service_role'
    or coalesce(nullif(current_setting('request.jwt.claim.role', true), ''), '') = 'service_role'
    or coalesce((auth.jwt() ->> 'role'), '') = 'service_role'
    or auth.uid() is null;
  ref text;
  owns_ref boolean;
begin
  if privileged then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.source like 'admin_%' then
      raise exception 'clients cannot create staff packages'
        using errcode = '42501';
    end if;
    new.linked_proposal_id := null;
    new.client_quote_eur := null;
    new.price_sent_at := null;
    new.customer_accepted_at := null;
    new.accepted_amount_eur := null;
    new.payment_reminder_sent_at := null;
    new.price_paid_at := null;
    new.price_paid_by := null;
    new.price_cancelled_at := null;
    new.price_offer_status := null;
    if new.config is not null and jsonb_typeof(new.config) = 'object' then
      new.config := new.config - 'adminQuote';
      ref := nullif(trim(new.config->>'enquiryReferenceId'), '');
      owns_ref := false;
      if ref is not null and ref ~* '^GSI-[A-Z0-9-]+$' and ref !~* '^GSI-PENDING$' then
        owns_ref := exists (
          select 1
          from public.profiles p
          where p.id = auth.uid()
            and (
              nullif(trim(p.account_reference_id), '') = ref
              or exists (
                select 1
                from public.enquiries e
                where e.reference_id = ref
                  and trim(coalesce(p.email, '')) <> ''
                  and lower(trim(coalesce(e.email, ''))) = lower(trim(p.email))
              )
            )
        );
      end if;
      if not owns_ref then
        new.config := new.config - 'enquiryReferenceId';
      end if;
    end if;
    return new;
  end if;

  if tg_op = 'UPDATE' then
    new.owner_id := old.owner_id;
    new.source := old.source;
    new.linked_proposal_id := old.linked_proposal_id;
    new.client_quote_eur := old.client_quote_eur;
    new.price_sent_at := old.price_sent_at;
    new.customer_accepted_at := old.customer_accepted_at;
    new.accepted_amount_eur := old.accepted_amount_eur;
    new.payment_reminder_sent_at := old.payment_reminder_sent_at;
    new.price_paid_at := old.price_paid_at;
    new.price_paid_by := old.price_paid_by;
    new.price_cancelled_at := old.price_cancelled_at;
    new.price_offer_status := old.price_offer_status;

    if old.config is null or jsonb_typeof(old.config) <> 'object' then
      if new.config is not null and jsonb_typeof(new.config) = 'object' then
        new.config := (new.config - 'adminQuote') - 'enquiryReferenceId';
      end if;
    elsif new.config is null or jsonb_typeof(new.config) <> 'object' then
      new.config := old.config;
    else
      if old.config ? 'adminQuote' then
        new.config := jsonb_set(new.config, '{adminQuote}', old.config->'adminQuote', true);
      else
        new.config := new.config - 'adminQuote';
      end if;
      if old.config ? 'enquiryReferenceId' then
        new.config := jsonb_set(new.config, '{enquiryReferenceId}', old.config->'enquiryReferenceId', true);
      else
        new.config := new.config - 'enquiryReferenceId';
      end if;
    end if;
    return new;
  end if;

  return new;
end;
$$;

revoke all on function public.package_builds_client_commercial_lock() from public, anon, authenticated;

drop trigger if exists package_builds_client_commercial_lock on public.package_builds;
create trigger package_builds_client_commercial_lock
  before insert or update on public.package_builds
  for each row
  execute function public.package_builds_client_commercial_lock();
