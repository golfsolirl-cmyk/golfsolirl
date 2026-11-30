-- Unguessable public driver trip-pass token (QR → /pass/<token>).

alter table public.transfer_bookings
  add column if not exists driver_pass_token text;

update public.transfer_bookings
set driver_pass_token = encode(gen_random_bytes(24), 'hex')
where driver_pass_token is null or trim(driver_pass_token) = '';

alter table public.transfer_bookings
  alter column driver_pass_token set default encode(gen_random_bytes(24), 'hex');

alter table public.transfer_bookings
  alter column driver_pass_token set not null;

create unique index if not exists transfer_bookings_driver_pass_token_key
  on public.transfer_bookings (driver_pass_token);

comment on column public.transfer_bookings.driver_pass_token is
  'Public trip-pass lookup token (48 hex chars) encoded in client QR at /pass/<token>.';