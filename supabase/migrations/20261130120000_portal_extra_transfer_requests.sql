-- Extra transfer requests from already-booked portal customers.
-- Each row is one request for one customer (owner_id). Many per customer.
-- Admin-only pricing: client_price_eur is null until admin sends the price.

create table if not exists public.portal_extra_transfer_requests (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,

  transfer_date date not null,
  pickup_hour smallint not null check (pickup_hour between 0 and 23),
  pickup_minute smallint not null check (pickup_minute between 0 and 59),
  passengers integer not null check (passengers >= 1 and passengers <= 16),

  from_kind text not null
    check (from_kind in ('hotel', 'golf_course', 'airport', 'other')),
  from_label text not null,
  from_detail text not null default '',
  from_lat double precision,
  from_lng double precision,

  to_kind text not null
    check (to_kind in ('hotel', 'golf_course', 'airport', 'other')),
  to_label text not null,
  to_detail text not null default '',
  to_lat double precision,
  to_lng double precision,

  reason text not null default ''
    check (reason in ('', 'night_out', 'golf', 'airport', 'restaurant', 'other')),
  notes text not null default '',
  flight_number text not null default '',
  approx_drive_minutes integer,

  status text not null default 'new'
    check (status in ('new', 'priced', 'confirmed', 'declined', 'paid')),

  -- Admin working price (never exposed as the public client figure until copied below)
  admin_price_eur numeric(12, 2),
  admin_note text not null default '',
  -- Copied from admin_price_eur when admin sends price; clients only trust this column for display
  client_price_eur numeric(12, 2),
  price_sent_at timestamptz,
  customer_accepted_at timestamptz,

  enquiry_reference_id text,
  trip_date_from date,
  trip_date_to date,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists portal_extra_transfer_requests_owner_created_idx
  on public.portal_extra_transfer_requests (owner_id, created_at desc);

create index if not exists portal_extra_transfer_requests_status_created_idx
  on public.portal_extra_transfer_requests (status, created_at desc);

comment on table public.portal_extra_transfer_requests is
  'Portal extra transfer requests from booked clients; admin prices each row separately.';

comment on column public.portal_extra_transfer_requests.admin_price_eur is
  'Admin-only working price in EUR. Clients must not rely on this until client_price_eur is set.';

comment on column public.portal_extra_transfer_requests.client_price_eur is
  'Price visible to the client after admin sends it. Null until send.';

alter table public.portal_extra_transfer_requests enable row level security;
alter table public.portal_extra_transfer_requests force row level security;

-- Clients must not read admin_price_eur / admin_note via PostgREST.
-- Admin pricing UI goes through the gateway (service_role). Clients select only these columns.
revoke all on table public.portal_extra_transfer_requests from public, anon;
grant select (
  id, owner_id,
  transfer_date, pickup_hour, pickup_minute, passengers,
  from_kind, from_label, from_detail, from_lat, from_lng,
  to_kind, to_label, to_detail, to_lat, to_lng,
  reason, notes, flight_number, approx_drive_minutes,
  status, client_price_eur, price_sent_at, customer_accepted_at,
  enquiry_reference_id, trip_date_from, trip_date_to,
  created_at, updated_at
) on public.portal_extra_transfer_requests to authenticated;

grant insert (
  owner_id,
  transfer_date, pickup_hour, pickup_minute, passengers,
  from_kind, from_label, from_detail, from_lat, from_lng,
  to_kind, to_label, to_detail, to_lat, to_lng,
  reason, notes, flight_number, approx_drive_minutes,
  enquiry_reference_id, trip_date_from, trip_date_to
) on public.portal_extra_transfer_requests to authenticated;

-- Client may only accept a priced request (status + accepted_at); enforced by trigger below.
grant update (status, customer_accepted_at, updated_at)
  on public.portal_extra_transfer_requests to authenticated;

-- Service role (gateway) has full access for admin price / note / status + emails.
grant all on table public.portal_extra_transfer_requests to service_role;

drop policy if exists "portal_extra_transfer_requests_select_own_or_admin"
  on public.portal_extra_transfer_requests;
create policy "portal_extra_transfer_requests_select_own_or_admin"
  on public.portal_extra_transfer_requests for select
  to authenticated
  using (auth.uid() = owner_id or public.is_admin());

drop policy if exists "portal_extra_transfer_requests_insert_own"
  on public.portal_extra_transfer_requests;
create policy "portal_extra_transfer_requests_insert_own"
  on public.portal_extra_transfer_requests for insert
  to authenticated
  with check (auth.uid() = owner_id);

drop policy if exists "portal_extra_transfer_requests_update_own_accept"
  on public.portal_extra_transfer_requests;
create policy "portal_extra_transfer_requests_update_own_accept"
  on public.portal_extra_transfer_requests for update
  to authenticated
  using (auth.uid() = owner_id or public.is_admin())
  with check (auth.uid() = owner_id or public.is_admin());

-- Guard: clients cannot invent prices or jump status; admins unrestricted.
create or replace function public.portal_extra_transfer_requests_write_guard()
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
      if new.owner_id is distinct from auth.uid() then
        raise exception 'owner_id must match signed-in user';
      end if;
      new.status := 'new';
      new.admin_price_eur := null;
      new.admin_note := '';
      new.client_price_eur := null;
      new.price_sent_at := null;
      new.customer_accepted_at := null;
    end if;
    new.updated_at := now();
    return new;
  end if;

  if tg_op = 'UPDATE' then
    new.updated_at := now();
    if privileged then
      return new;
    end if;

    -- Clients: only accept a priced request that already has a visible client price.
    if old.owner_id is distinct from auth.uid() then
      raise exception 'not allowed';
    end if;

    if new.owner_id is distinct from old.owner_id
      or new.transfer_date is distinct from old.transfer_date
      or new.pickup_hour is distinct from old.pickup_hour
      or new.pickup_minute is distinct from old.pickup_minute
      or new.passengers is distinct from old.passengers
      or new.from_kind is distinct from old.from_kind
      or new.from_label is distinct from old.from_label
      or new.from_detail is distinct from old.from_detail
      or new.from_lat is distinct from old.from_lat
      or new.from_lng is distinct from old.from_lng
      or new.to_kind is distinct from old.to_kind
      or new.to_label is distinct from old.to_label
      or new.to_detail is distinct from old.to_detail
      or new.to_lat is distinct from old.to_lat
      or new.to_lng is distinct from old.to_lng
      or new.reason is distinct from old.reason
      or new.notes is distinct from old.notes
      or new.flight_number is distinct from old.flight_number
      or new.approx_drive_minutes is distinct from old.approx_drive_minutes
      or new.admin_price_eur is distinct from old.admin_price_eur
      or new.admin_note is distinct from old.admin_note
      or new.client_price_eur is distinct from old.client_price_eur
      or new.price_sent_at is distinct from old.price_sent_at
      or new.enquiry_reference_id is distinct from old.enquiry_reference_id
      or new.trip_date_from is distinct from old.trip_date_from
      or new.trip_date_to is distinct from old.trip_date_to
    then
      raise exception 'clients may only accept a priced transfer request';
    end if;

    if not (
      old.status = 'priced'
      and old.client_price_eur is not null
      and new.status = 'confirmed'
      and new.customer_accepted_at is not null
    ) then
      raise exception 'clients may only accept a priced transfer request';
    end if;

    return new;
  end if;

  return new;
end;
$$;

revoke all on function public.portal_extra_transfer_requests_write_guard() from public, anon, authenticated;

drop trigger if exists portal_extra_transfer_requests_write_guard
  on public.portal_extra_transfer_requests;
create trigger portal_extra_transfer_requests_write_guard
  before insert or update on public.portal_extra_transfer_requests
  for each row
  execute function public.portal_extra_transfer_requests_write_guard();

-- Realtime optional (portal list refresh)
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'portal_extra_transfer_requests'
    ) then
      execute 'alter publication supabase_realtime add table public.portal_extra_transfer_requests';
    end if;
  end if;
end $$;
