-- =============================================================
-- Test data for trying the app before the "add property" screens exist.
-- 1. Log in to the app once (so your owner account exists).
-- 2. Change the email and UPI ID below to yours.
-- 3. Supabase → SQL Editor → paste → Run.
-- The last line prints your test tenant's dues-page link token.
-- =============================================================
do $$
declare
  v_email   text := 'you@example.com';    -- the email you log in with
  v_upi     text := 'yourname@okaxis';    -- your UPI ID (shown on the tenant page)
  v_owner   uuid;
  v_prop    uuid;
  v_unit    uuid;
  v_tenant  uuid;
  v_month   date := date_trunc('month', current_date)::date;
begin
  select id into v_owner from auth.users where email = v_email;
  if v_owner is null then
    raise exception 'No user with email %. Log in to the app once first, then run this again.', v_email;
  end if;

  update public.owners
     set full_name = 'Test Owner', upi_id = v_upi, upi_payee_name = 'Test Owner'
   where id = v_owner;

  insert into public.properties (owner_id, name, type, address)
  values (v_owner, 'Test Residency', 'building', 'Test address')
  returning id into v_prop;

  insert into public.units (owner_id, property_id, label, kind, default_rent)
  values (v_owner, v_prop, 'Flat 101', 'flat', 12000)
  returning id into v_unit;

  insert into public.tenants (owner_id, unit_id, full_name, phone, rent_amount, due_day, move_in_date)
  values (v_owner, v_unit, 'Test Tenant', '9876543210', 12000, 5, v_month)
  returning id into v_tenant;

  insert into public.rent_records (owner_id, tenant_id, period, due_date, amount_due)
  values (v_owner, v_tenant, v_month, v_month + 4, 12000);
end $$;

select full_name as tenant, '/d/' || dues_token as dues_page_path
from public.tenants
order by created_at desc
limit 1;
