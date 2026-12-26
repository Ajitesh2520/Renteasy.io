-- =============================================================
-- 0005: the tenant dues page also shows when rent was paid, and why the owner
-- marked an "I've paid" claim as not received.
-- (A function's return columns can't be changed in place, so it is recreated.)
-- =============================================================

drop function if exists public.get_dues(text);

create function public.get_dues(p_token text)
returns table (
  tenant_name      text,
  property_name    text,
  unit_label       text,
  period           date,
  due_date         date,
  amount_due       numeric,
  extra_charges    numeric,
  extra_note       text,
  status           public.rent_status,
  owner_name       text,
  upi_id           text,
  upi_payee_name   text,
  paid_on          date,
  rejected_reason  text
)
language sql stable security definer set search_path = '' as $$
  select t.full_name, p.name, u.label,
         r.period, r.due_date, r.amount_due, r.extra_charges, r.extra_note, r.status,
         o.full_name, o.upi_id, coalesce(o.upi_payee_name, o.full_name),
         r.paid_on, r.rejected_reason
  from public.tenants t
  join public.units u      on u.id = t.unit_id
  join public.properties p on p.id = u.property_id
  join public.owners o     on o.id = t.owner_id
  left join lateral (
    select * from public.rent_records rr
    where rr.tenant_id = t.id
    order by (rr.status <> 'paid') desc, rr.period desc
    limit 1
  ) r on true
  where t.dues_token = p_token
    and length(p_token) >= 32
  limit 1;
$$;

revoke all on function public.get_dues(text) from public;
grant execute on function public.get_dues(text) to anon, authenticated;
