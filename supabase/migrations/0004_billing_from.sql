-- =============================================================
-- 0004: the first month RentEasy bills a tenant for
--
-- Owners join mid-cycle: most tenants already paid this month outside the app,
-- so the owner picks which month RentEasy starts collecting (usually next month).
-- generate_rent_records() skips months before it, and can now start next month's
-- rent early (e.g. on the 27th, to send reminders before the 5th).
-- =============================================================

alter table public.tenants
  add column if not exists billing_from date
  check (billing_from is null or extract(day from billing_from) = 1);

create or replace function public.generate_rent_records(p_period date default date_trunc('month', (now() at time zone 'Asia/Kolkata'))::date)
returns integer language plpgsql security invoker set search_path = '' as $$
declare
  v_period date := date_trunc('month', p_period)::date;
  v_next   date := (date_trunc('month', (now() at time zone 'Asia/Kolkata')) + interval '1 month')::date;
  v_count  integer;
begin
  -- At most one month ahead, so a stray call can't create bills for next year.
  if v_period > v_next then
    raise exception 'can only start rent up to next month' using errcode = '22023';
  end if;

  insert into public.rent_records (owner_id, tenant_id, period, due_date, amount_due)
  select t.owner_id, t.id, v_period,
         make_date(extract(year from v_period)::int, extract(month from v_period)::int, t.due_day),
         t.rent_amount
  from public.tenants t
  where t.owner_id = (select auth.uid())
    and t.status = 'active'
    and t.move_in_date <= (v_period + interval '1 month - 1 day')::date
    and coalesce(t.billing_from, date_trunc('month', t.move_in_date)::date) <= v_period
  on conflict (tenant_id, period) do nothing;

  get diagnostics v_count = row_count;
  return v_count;
end $$;

revoke all on function public.generate_rent_records(date) from public, anon;
grant execute on function public.generate_rent_records(date) to authenticated;
