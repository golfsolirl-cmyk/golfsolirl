-- Guests can update their own transfer_bookings row (status, cancel_reason, payment_attempt).
-- Rebook is a service-role write that used to force payment_status back to unpaid.
-- Freeze the cancel/reopen columns once money is on the row so a paid trip cannot be
-- reshaped into the unpaid-timeout cancel that rebook accepts.
-- Assigned drivers may still move operational status (en route, picked up).

create or replace function public.transfer_bookings_payment_columns_privileged_only()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  privileged boolean;
  assigned_driver boolean;
  settled boolean;
begin
  if tg_op = 'INSERT' then
    return new;
  end if;

  privileged :=
    public.is_admin()
    or coalesce(auth.role(), '') = 'service_role'
    or coalesce(nullif(current_setting('request.jwt.claim.role', true), ''), '') = 'service_role'
    or coalesce((auth.jwt() ->> 'role'), '') = 'service_role';

  if privileged then
    return new;
  end if;

  new.payment_status := old.payment_status;
  new.deposit_percent := old.deposit_percent;
  new.balance_remind_at := old.balance_remind_at;
  new.balance_remind_sent_at := old.balance_remind_sent_at;
  new.admin_price_eur := old.admin_price_eur;
  new.admin_price_vat_treatment := old.admin_price_vat_treatment;
  new.stripe_payment_intent_id := old.stripe_payment_intent_id;
  new.stripe_checkout_session_id := old.stripe_checkout_session_id;
  new.transfer_refund_total_eur := old.transfer_refund_total_eur;
  new.transfer_refund_status := old.transfer_refund_status;
  new.payment_source := old.payment_source;
  new.amount_received_eur := old.amount_received_eur;

  assigned_driver :=
    public.is_driver()
    and old.assigned_driver_id is not null
    and exists (
      select 1
      from public.drivers d
      where d.id = old.assigned_driver_id
        and d.auth_user_id = auth.uid()
    );

  -- Drivers update job status. They do not get to forge an unpaid-timeout reopen.
  new.cancel_reason := old.cancel_reason;
  new.payment_attempt := old.payment_attempt;
  new.unpaid_deadline_at := old.unpaid_deadline_at;

  settled :=
    old.payment_status in ('deposit', 'paid')
    or coalesce(old.amount_received_eur, 0) > 0
    or coalesce(btrim(old.stripe_payment_intent_id), '') <> ''
    or coalesce(btrim(old.stripe_checkout_session_id), '') <> ''
    or coalesce(nullif(btrim(old.transfer_refund_status), ''), 'none') <> 'none';

  if settled and not assigned_driver then
    new.status := old.status;
  end if;

  return new;
end;
$$;

revoke all on function public.transfer_bookings_payment_columns_privileged_only() from public, anon, authenticated;

comment on function public.transfer_bookings_payment_columns_privileged_only() is
  'Non-privileged updates cannot change payment columns. Once money is recorded, guests also cannot change status, cancel reason, payment attempt, or the unpaid deadline. Assigned drivers may still change status.';
