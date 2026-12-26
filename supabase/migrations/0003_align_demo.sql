-- =============================================================
-- 0003: align the database with the features built in the demo
-- =============================================================

-- The demo logs three kinds of WhatsApp message: reminder, rent request and receipt.
alter type public.message_kind rename value 'collection' to 'request';
alter type public.message_kind add value if not exists 'receipt';

-- Why the owner rejected a tenant's "I've paid" claim (shown to the tenant on their dues page).
alter table public.rent_records
  add column if not exists rejected_reason text
  check (rejected_reason is null or length(rejected_reason) <= 300);
