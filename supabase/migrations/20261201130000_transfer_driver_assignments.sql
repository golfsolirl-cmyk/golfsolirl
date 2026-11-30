-- Admin emails external drivers a trip-pass link (no client prices in mail).
-- Latest row per transfer_booking_id is the current assignment; resend inserts a new row.

create table if not exists public.transfer_driver_assignments (
  id uuid primary key default gen_random_uuid(),
  transfer_booking_id uuid not null references public.transfer_bookings (id) on delete cascade,
  driver_email text not null,
  driver_name text,
  note text,
  sent_at timestamptz not null default now(),
  sent_by_admin_id uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists transfer_driver_assignments_booking_sent_idx
  on public.transfer_driver_assignments (transfer_booking_id, sent_at desc);

comment on table public.transfer_driver_assignments is
  'External driver assignment emails (trip pass QR). One row per send; latest by sent_at is current.';

alter table public.transfer_driver_assignments enable row level security;

drop policy if exists "transfer_driver_assignments_admin_all" on public.transfer_driver_assignments;
create policy "transfer_driver_assignments_admin_all"
  on public.transfer_driver_assignments for all
  using (public.is_admin())
  with check (public.is_admin());