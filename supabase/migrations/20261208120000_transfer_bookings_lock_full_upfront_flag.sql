-- Keep next_available_driver (full upfront vs deposit) admin-controlled once a quote exists.
-- Guests can still set the flag on INSERT. A later client/driver UPDATE must not clear it:
-- portal "due now", payment-request email, and /api/transfer-checkout all treat false as a deposit.

create or replace function public.transfer_bookings_payment_columns_privileged_only()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  privileged boolean;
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

  -- Quoted full-upfront vs deposit. See shared/transfer-full-upfront-lock.mjs.
  if coalesce(old.admin_price_eur, 0) >= 0.5
     or coalesce(old.payment_status, 'unpaid') is distinct from 'unpaid'
  then
    new.next_available_driver := old.next_available_driver;
  end if;

  return new;
end;
$$;

revoke all on function public.transfer_bookings_payment_columns_privileged_only() from public, anon, authenticated;

comment on column public.transfer_bookings.next_available_driver is
  'When true, the guest pays the quoted total in one step (no deposit split). Guests may set this on insert. After a payable quote (admin_price_eur >= 0.50) or any recorded payment, only admin/service_role may change it.';
