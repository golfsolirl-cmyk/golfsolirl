-- Universal portal price offers: accept → pay timers → paid / Cancelled (unpaid).
-- Additive. Safe before apply: API + UI degrade when this table is missing.
-- Status value cancelled_unpaid; visible labels say Cancelled (portal + admin).

create table if not exists public.portal_price_offers (
  id uuid primary key default gen_random_uuid(),

  kind text not null
    check (kind in (
      'extra_transfer',
      'transfer_booking',
      'portal_invoice',
      'interest_ticket',
      'desk_quote',
      'package_build'
    )),
  source_id uuid not null,
  owner_id uuid not null references public.profiles (id) on delete cascade,

  title text not null default '',
  summary text not null default '',
  amount_eur numeric(12, 2) not null check (amount_eur >= 0),
  currency text not null default 'eur',
  payment_reference text not null default '',

  status text not null default 'priced'
    check (status in ('priced', 'accepted', 'paid', 'refunded', 'cancelled_unpaid', 'declined')),

  price_sent_at timestamptz not null default now(),
  customer_accepted_at timestamptz,
  accepted_amount_eur numeric(12, 2),
  payment_reminder_sent_at timestamptz,
  paid_at timestamptz,
  paid_by uuid references public.profiles (id) on delete set null,
  payment_method text not null default 'Bank transfer (Monzo)',
  cancelled_at timestamptz,
  question_message text not null default '',

  -- Receipt (issued once on mark-paid; resendable without changing number)
  receipt_number text,
  receipt_sent_at timestamptz,
  receipt_pdf_storage_path text,
  receipt_portal_document_id uuid,

  -- Full refund (only from paid; idempotent)
  refunded_at timestamptz,
  refunded_by uuid references public.profiles (id) on delete set null,
  refund_note text not null default '',
  refund_receipt_number text,
  refund_receipt_sent_at timestamptz,
  refund_receipt_pdf_storage_path text,
  refund_receipt_portal_document_id uuid,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  unique (kind, source_id)
);

create sequence if not exists public.portal_price_offer_receipt_seq
  as bigint
  start with 1001
  increment by 1
  minvalue 1001
  no maxvalue
  cache 1;

comment on sequence public.portal_price_offer_receipt_seq is
  'Sequential suffix for GSOL-RCPT-###### receipt numbers on portal_price_offers.';

create index if not exists portal_price_offers_owner_created_idx
  on public.portal_price_offers (owner_id, created_at desc);

create index if not exists portal_price_offers_status_accepted_idx
  on public.portal_price_offers (status, customer_accepted_at)
  where status = 'accepted';

create index if not exists portal_price_offers_status_created_idx
  on public.portal_price_offers (status, created_at desc);

create unique index if not exists portal_price_offers_receipt_number_uidx
  on public.portal_price_offers (receipt_number)
  where receipt_number is not null;

create unique index if not exists portal_price_offers_refund_receipt_number_uidx
  on public.portal_price_offers (refund_receipt_number)
  where refund_receipt_number is not null;

comment on table public.portal_price_offers is
  'Admin-sent prices awaiting client accept; then pay timers (48h reminder, 72h Cancelled unpaid). Refunded rows are excluded from timers.';

comment on column public.portal_price_offers.status is
  'priced | accepted | paid | refunded | cancelled_unpaid | declined. UI labels Cancelled for cancelled_unpaid; Refunded for refunded.';

comment on column public.portal_price_offers.payment_reminder_sent_at is
  'Set once when the 48h payment reminder email is sent; never double-send.';

comment on column public.portal_price_offers.cancelled_at is
  'Set when status becomes cancelled_unpaid (72h after accept without payment).';

comment on column public.portal_price_offers.receipt_number is
  'Unique receipt id e.g. GSOL-RCPT-001001; assigned once on first mark-paid.';

comment on column public.portal_price_offers.receipt_sent_at is
  'When the branded receipt email was first sent; resend does not clear this.';

comment on column public.portal_price_offers.receipt_pdf_storage_path is
  'Path in client-portal-pdfs bucket for the downloadable receipt PDF.';

comment on column public.portal_price_offers.refunded_at is
  'When admin issued a full refund; status becomes refunded. Cron ignores these rows.';

comment on column public.portal_price_offers.refund_receipt_number is
  'Unique refund receipt id referencing the original receipt number, e.g. GSOL-RCPT-001001-RF.';

alter table public.portal_price_offers enable row level security;
alter table public.portal_price_offers force row level security;

revoke all on table public.portal_price_offers from public, anon;

-- Clients may read their own offers (no admin-only secrets on this table).
grant select on table public.portal_price_offers to authenticated;

-- Clients may only flip accept / question fields (enforced by trigger).
grant update (
  status,
  customer_accepted_at,
  accepted_amount_eur,
  question_message,
  updated_at
) on table public.portal_price_offers to authenticated;

grant all on table public.portal_price_offers to service_role;

drop policy if exists "portal_price_offers_select_own_or_admin"
  on public.portal_price_offers;
create policy "portal_price_offers_select_own_or_admin"
  on public.portal_price_offers for select
  to authenticated
  using (auth.uid() = owner_id or public.is_admin());

drop policy if exists "portal_price_offers_update_own_accept"
  on public.portal_price_offers;
create policy "portal_price_offers_update_own_accept"
  on public.portal_price_offers for update
  to authenticated
  using (auth.uid() = owner_id or public.is_admin())
  with check (auth.uid() = owner_id or public.is_admin());

-- No client inserts; gateway (service_role) upserts when admin sends a price.
drop policy if exists "portal_price_offers_insert_admin"
  on public.portal_price_offers;
create policy "portal_price_offers_insert_admin"
  on public.portal_price_offers for insert
  to authenticated
  with check (public.is_admin());

create or replace function public.portal_price_offers_write_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  privileged boolean :=
    public.is_admin()
    or coalesce(auth.role(), '') = 'service_role'
    or coalesce(nullif(current_setting('request.jwt.claim.role', true), ''), '') = 'service_role';
begin
  if tg_op = 'INSERT' then
    if not privileged then
      raise exception 'only admin or service role may create price offers';
    end if;
    new.updated_at := now();
    return new;
  end if;

  if tg_op = 'UPDATE' then
    new.updated_at := now();
    if privileged then
      return new;
    end if;

    if old.owner_id is distinct from auth.uid() then
      raise exception 'not allowed';
    end if;

    -- Clients cannot change identity, amount, or payment/admin fields.
    if new.owner_id is distinct from old.owner_id
      or new.kind is distinct from old.kind
      or new.source_id is distinct from old.source_id
      or new.title is distinct from old.title
      or new.summary is distinct from old.summary
      or new.amount_eur is distinct from old.amount_eur
      or new.currency is distinct from old.currency
      or new.payment_reference is distinct from old.payment_reference
      or new.price_sent_at is distinct from old.price_sent_at
      or new.payment_reminder_sent_at is distinct from old.payment_reminder_sent_at
      or new.paid_at is distinct from old.paid_at
      or new.paid_by is distinct from old.paid_by
      or new.payment_method is distinct from old.payment_method
      or new.cancelled_at is distinct from old.cancelled_at
      or new.receipt_number is distinct from old.receipt_number
      or new.receipt_sent_at is distinct from old.receipt_sent_at
      or new.receipt_pdf_storage_path is distinct from old.receipt_pdf_storage_path
      or new.receipt_portal_document_id is distinct from old.receipt_portal_document_id
      or new.refunded_at is distinct from old.refunded_at
      or new.refunded_by is distinct from old.refunded_by
      or new.refund_note is distinct from old.refund_note
      or new.refund_receipt_number is distinct from old.refund_receipt_number
      or new.refund_receipt_sent_at is distinct from old.refund_receipt_sent_at
      or new.refund_receipt_pdf_storage_path is distinct from old.refund_receipt_pdf_storage_path
      or new.refund_receipt_portal_document_id is distinct from old.refund_receipt_portal_document_id
    then
      raise exception 'clients may only accept or question a priced offer';
    end if;

    -- Accept: priced → accepted with matching amount stamp.
    if old.status = 'priced'
      and new.status = 'accepted'
      and new.customer_accepted_at is not null
      and new.accepted_amount_eur is not null
      and abs(new.accepted_amount_eur - old.amount_eur) < 0.005
    then
      return new;
    end if;

    -- Question / soft decline: priced → declined with a short message.
    if old.status = 'priced'
      and new.status = 'declined'
      and length(trim(coalesce(new.question_message, ''))) > 0
    then
      return new;
    end if;

    raise exception 'clients may only accept or question a priced offer';
  end if;

  return new;
end;
$$;

revoke all on function public.portal_price_offers_write_guard() from public, anon, authenticated;

drop trigger if exists portal_price_offers_write_guard
  on public.portal_price_offers;
create trigger portal_price_offers_write_guard
  before insert or update on public.portal_price_offers
  for each row
  execute function public.portal_price_offers_write_guard();

-- Extend extra-transfer statuses for Cancelled unpaid + paid tracking columns.
do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'portal_extra_transfer_requests'
  ) then
    alter table public.portal_extra_transfer_requests
      drop constraint if exists portal_extra_transfer_requests_status_check;
    alter table public.portal_extra_transfer_requests
      add constraint portal_extra_transfer_requests_status_check
      check (status in ('new', 'priced', 'confirmed', 'declined', 'paid', 'refunded', 'cancelled_unpaid'));

    alter table public.portal_extra_transfer_requests
      add column if not exists payment_reminder_sent_at timestamptz,
      add column if not exists paid_at timestamptz,
      add column if not exists paid_by uuid references public.profiles (id) on delete set null,
      add column if not exists cancelled_at timestamptz,
      add column if not exists accepted_amount_eur numeric(12, 2),
      add column if not exists refunded_at timestamptz,
      add column if not exists refunded_by uuid references public.profiles (id) on delete set null;

    comment on column public.portal_extra_transfer_requests.accepted_amount_eur is
      'Amount the customer accepted; must match client_price_eur at accept time.';
  end if;
end $$;

-- Transfer bookings: accept / pay / Cancelled unpaid lifecycle (does not block existing pay flows).
alter table public.transfer_bookings
  add column if not exists price_offer_status text,
  add column if not exists price_sent_at timestamptz,
  add column if not exists customer_accepted_at timestamptz,
  add column if not exists accepted_amount_eur numeric(12, 2),
  add column if not exists payment_reminder_sent_at timestamptz,
  add column if not exists price_paid_at timestamptz,
  add column if not exists price_paid_by uuid references public.profiles (id) on delete set null,
  add column if not exists price_cancelled_at timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'transfer_bookings_price_offer_status_check'
  ) then
    alter table public.transfer_bookings
      add constraint transfer_bookings_price_offer_status_check
      check (
        price_offer_status is null
        or price_offer_status in ('priced', 'accepted', 'paid', 'refunded', 'cancelled_unpaid', 'declined')
      );
  end if;
end $$;

-- Portal invoices
alter table public.portal_invoices
  add column if not exists price_offer_status text,
  add column if not exists customer_accepted_at timestamptz,
  add column if not exists accepted_amount_cents integer,
  add column if not exists payment_reminder_sent_at timestamptz,
  add column if not exists price_paid_at timestamptz,
  add column if not exists price_paid_by uuid references public.profiles (id) on delete set null,
  add column if not exists price_cancelled_at timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'portal_invoices_price_offer_status_check'
  ) then
    alter table public.portal_invoices
      add constraint portal_invoices_price_offer_status_check
      check (
        price_offer_status is null
        or price_offer_status in ('priced', 'accepted', 'paid', 'refunded', 'cancelled_unpaid', 'declined')
      );
  end if;
end $$;

-- Interest ticket quotes: dual price + accept lifecycle
alter table public.portal_interest_tickets
  add column if not exists client_quote_eur numeric(12, 2),
  add column if not exists price_sent_at timestamptz,
  add column if not exists customer_accepted_at timestamptz,
  add column if not exists accepted_amount_eur numeric(12, 2),
  add column if not exists payment_reminder_sent_at timestamptz,
  add column if not exists price_paid_at timestamptz,
  add column if not exists price_paid_by uuid references public.profiles (id) on delete set null,
  add column if not exists price_cancelled_at timestamptz,
  add column if not exists price_offer_status text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'portal_interest_tickets_price_offer_status_check'
  ) then
    alter table public.portal_interest_tickets
      add constraint portal_interest_tickets_price_offer_status_check
      check (
        price_offer_status is null
        or price_offer_status in ('priced', 'accepted', 'paid', 'refunded', 'cancelled_unpaid', 'declined')
      );
  end if;
end $$;

comment on column public.portal_interest_tickets.client_quote_eur is
  'Quote visible to the client after admin sends it. Null until send.';

-- Desk quotes: portal accept alignment + pay timers
alter table public.desk_quotes
  add column if not exists accepted_amount_cents integer,
  add column if not exists payment_reminder_sent_at timestamptz,
  add column if not exists price_paid_at timestamptz,
  add column if not exists price_paid_by uuid references public.profiles (id) on delete set null,
  add column if not exists price_cancelled_at timestamptz,
  add column if not exists price_offer_status text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'desk_quotes_price_offer_status_check'
  ) then
    alter table public.desk_quotes
      add constraint desk_quotes_price_offer_status_check
      check (
        price_offer_status is null
        or price_offer_status in ('priced', 'accepted', 'paid', 'refunded', 'cancelled_unpaid', 'declined')
      );
  end if;
end $$;

-- Package / website quotes
alter table public.package_builds
  add column if not exists client_quote_eur numeric(12, 2),
  add column if not exists price_sent_at timestamptz,
  add column if not exists customer_accepted_at timestamptz,
  add column if not exists accepted_amount_eur numeric(12, 2),
  add column if not exists payment_reminder_sent_at timestamptz,
  add column if not exists price_paid_at timestamptz,
  add column if not exists price_paid_by uuid references public.profiles (id) on delete set null,
  add column if not exists price_cancelled_at timestamptz,
  add column if not exists price_offer_status text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'package_builds_price_offer_status_check'
  ) then
    alter table public.package_builds
      add constraint package_builds_price_offer_status_check
      check (
        price_offer_status is null
        or price_offer_status in ('priced', 'accepted', 'paid', 'refunded', 'cancelled_unpaid', 'declined')
      );
  end if;
end $$;

-- RPC for sequential receipt numbers (GSOL-RCPT-######).
create or replace function public.allocate_portal_price_offer_receipt_number()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  n bigint;
begin
  n := nextval('public.portal_price_offer_receipt_seq');
  return 'GSOL-RCPT-' || lpad(n::text, 6, '0');
end;
$$;

revoke all on function public.allocate_portal_price_offer_receipt_number() from public, anon, authenticated;
grant execute on function public.allocate_portal_price_offer_receipt_number() to service_role;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'portal_price_offers'
    ) then
      execute 'alter publication supabase_realtime add table public.portal_price_offers';
    end if;
  end if;
end $$;
