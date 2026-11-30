-- Admin customer lookup by email: case-insensitive indexes on lower(email).
-- Plus blocked_emails for admin block/unblock (enforced on public form/API routes).

-- ---------------------------------------------------------------------------
-- blocked_emails (admin-only)
-- ---------------------------------------------------------------------------
create table if not exists public.blocked_emails (
  email text primary key,
  reason text not null default '',
  blocked_by text not null default '',
  blocked_at timestamptz not null default now(),
  constraint blocked_emails_email_lower check (email = lower(btrim(email)))
);

comment on table public.blocked_emails is
  'Admin block list for customer emails. Public forms/APIs reject quietly; admin UI can unblock.';

create unique index if not exists blocked_emails_email_lower_uidx
  on public.blocked_emails (lower(btrim(email)));

create index if not exists blocked_emails_blocked_at_idx
  on public.blocked_emails (blocked_at desc);

alter table public.blocked_emails enable row level security;
alter table public.blocked_emails force row level security;

revoke all on table public.blocked_emails from public, anon, authenticated;
grant all on table public.blocked_emails to service_role;

drop policy if exists "blocked_emails_admin_all" on public.blocked_emails;
create policy "blocked_emails_admin_all"
  on public.blocked_emails for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Carry forward any existing auth_email_blocks rows (legacy block list).
insert into public.blocked_emails (email, reason, blocked_by, blocked_at)
select
  lower(btrim(email)),
  coalesce(reason, ''),
  '',
  coalesce(blocked_at, now())
from public.auth_email_blocks
where email is not null and btrim(email) <> ''
on conflict (email) do nothing;

-- ---------------------------------------------------------------------------
-- Lookup indexes
-- ---------------------------------------------------------------------------
create index if not exists enquiries_email_lower_idx
  on public.enquiries (lower(btrim(email)));

create index if not exists profiles_email_lower_idx
  on public.profiles (lower(btrim(email)))
  where email is not null and btrim(email) <> '';

create index if not exists transfer_bookings_client_email_lower_idx
  on public.transfer_bookings (lower(btrim(client_email)))
  where client_email is not null and btrim(client_email) <> '';

-- desk_quotes already has desk_quotes_email_idx on (lower(customer_email), created_at desc).

create index if not exists client_enquiry_documents_customer_email_lower_idx
  on public.client_enquiry_documents (lower(btrim(customer_email)))
  where customer_email is not null and btrim(customer_email) <> '';

create index if not exists driver_calendar_bookings_customer_email_lower_idx
  on public.driver_calendar_bookings (lower(btrim(customer_email)))
  where customer_email is not null and btrim(customer_email) <> '';

create index if not exists website_testimonials_email_lower_idx
  on public.website_testimonials (lower(btrim(email)))
  where email is not null and btrim(email) <> '';

create index if not exists email_activity_to_email_lower_idx
  on public.email_activity (lower(btrim(to_email)))
  where to_email is not null and btrim(to_email) <> '';

create index if not exists email_account_anchors_email_lower_idx
  on public.email_account_anchors (lower(btrim(email)));
