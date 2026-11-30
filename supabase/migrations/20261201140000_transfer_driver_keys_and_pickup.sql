-- Driver mode keys (from assignment email) + pickup confirmations from /pass/<token>.

create table if not exists public.transfer_driver_keys (
  id uuid primary key default gen_random_uuid(),
  driver_token text not null,
  driver_email text not null,
  driver_name text,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

create unique index if not exists transfer_driver_keys_token_key
  on public.transfer_driver_keys (driver_token);

create index if not exists transfer_driver_keys_email_idx
  on public.transfer_driver_keys (lower(driver_email));

comment on table public.transfer_driver_keys is
  'Long-lived driver-mode tokens emailed as Open driver mode links. Required to Confirm pickup on /pass/<token>.';

alter table public.transfer_driver_keys enable row level security;

drop policy if exists "transfer_driver_keys_admin_all" on public.transfer_driver_keys;
create policy "transfer_driver_keys_admin_all"
  on public.transfer_driver_keys for all
  using (public.is_admin())
  with check (public.is_admin());

-- Link assignment sends to a driver key (optional FK).
alter table public.transfer_driver_assignments
  add column if not exists driver_key_id uuid references public.transfer_driver_keys (id) on delete set null;

create index if not exists transfer_driver_assignments_driver_key_idx
  on public.transfer_driver_assignments (driver_key_id);

create table if not exists public.transfer_pickup_confirmations (
  id uuid primary key default gen_random_uuid(),
  transfer_booking_id uuid not null references public.transfer_bookings (id) on delete cascade,
  assignment_id uuid references public.transfer_driver_assignments (id) on delete set null,
  driver_key_id uuid references public.transfer_driver_keys (id) on delete set null,
  driver_email text not null,
  driver_name text,
  pickup_confirmed_at timestamptz not null default now(),
  admin_notified_at timestamptz,
  created_at timestamptz not null default now(),
  constraint transfer_pickup_confirmations_booking_unique unique (transfer_booking_id)
);

create index if not exists transfer_pickup_confirmations_confirmed_idx
  on public.transfer_pickup_confirmations (pickup_confirmed_at desc);

comment on table public.transfer_pickup_confirmations is
  'One row per transfer booking when an assigned driver confirms pickup via driver-mode + /pass/<token>.';

alter table public.transfer_pickup_confirmations enable row level security;

drop policy if exists "transfer_pickup_confirmations_admin_all" on public.transfer_pickup_confirmations;
create policy "transfer_pickup_confirmations_admin_all"
  on public.transfer_pickup_confirmations for all
  using (public.is_admin())
  with check (public.is_admin());

-- Client may read confirmation time for their own bookings (Planner “completed”).
drop policy if exists "transfer_pickup_confirmations_select_own_booking" on public.transfer_pickup_confirmations;
create policy "transfer_pickup_confirmations_select_own_booking"
  on public.transfer_pickup_confirmations for select
  using (
    exists (
      select 1
      from public.transfer_bookings b
      where b.id = transfer_pickup_confirmations.transfer_booking_id
        and b.client_user_id = auth.uid()
    )
  );
