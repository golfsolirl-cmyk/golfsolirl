-- Driver mobile for client "Your driver" contact (paid in full only — enforced in app layer).
-- Do not apply from the agent; provide for manual / CI migrate.

alter table public.transfer_driver_assignments
  add column if not exists driver_phone text;

comment on column public.transfer_driver_assignments.driver_phone is
  'Driver mobile (E.164 preferred). Shown to the client only when the booking is paid in full.';

alter table public.transfer_driver_keys
  add column if not exists driver_phone text;

comment on column public.transfer_driver_keys.driver_phone is
  'Optional driver mobile mirrored from the latest assignment send.';
