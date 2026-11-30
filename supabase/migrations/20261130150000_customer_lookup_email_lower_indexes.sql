-- Admin customer lookup by email: case-insensitive indexes on lower(email).
-- Do not invent data; these only speed equality/ilike-style lookups after trim/lower.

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
