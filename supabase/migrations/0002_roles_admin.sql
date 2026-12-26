-- =============================================================
-- 0002: platform roles, owner accounts, super-admin functions
--
-- Roles:
--   super admin  a row in platform_admins (added by hand, see the bottom of this file)
--   owner        every other signed-in user (an owners row is made on sign-up)
--   tenant       no login; reads dues only through get_dues(token)
--
-- The super admin sees counts only (properties, units, tenants, money totals),
-- never tenant names or phone numbers. Every admin function needs a two-factor
-- session (aal2), so a stolen email inbox alone can't open the admin area.
-- =============================================================

-- ---------- owner accounts (admin-managed, owners can't edit) ----------
create type public.owner_status as enum ('active', 'suspended');

create table public.owner_accounts (
  owner_id       uuid primary key references public.owners (id) on delete cascade,
  status         public.owner_status not null default 'active',
  plan           text not null default 'pilot',
  trial_ends_at  date,
  notes          text,                                  -- internal, never shown to the owner
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create trigger owner_accounts_updated_at before update on public.owner_accounts
  for each row execute function public.set_updated_at();

-- No policies: only the security-definer functions below (and the secret key) can read or write it.
alter table public.owner_accounts enable row level security;

insert into public.owner_accounts (owner_id)
select id from public.owners
on conflict (owner_id) do nothing;

create or replace function public.handle_new_owner()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.owner_accounts (owner_id) values (new.id)
  on conflict (owner_id) do nothing;
  return new;
end $$;

create trigger on_owner_created
  after insert on public.owners
  for each row execute function public.handle_new_owner();

-- ---------- platform admins ----------
create table public.platform_admins (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now()
);
alter table public.platform_admins enable row level security;  -- no policies

-- ---------- audit log of admin actions ----------
create table public.admin_audit_log (
  id          bigint generated always as identity primary key,
  admin_id    uuid not null references auth.users (id),
  action      text not null,
  owner_id    uuid references public.owners (id) on delete set null,
  details     jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);
create index admin_audit_log_created_idx on public.admin_audit_log (created_at desc);
alter table public.admin_audit_log enable row level security;  -- no policies

-- ---------- helpers ----------
create or replace function public.is_super_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.platform_admins where user_id = (select auth.uid()));
$$;

-- True when the signed-in owner is not suspended. Used inside every owner RLS policy,
-- so a suspended owner loses access in the database, not only in the app.
create or replace function public.owner_is_active()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select status = 'active' from public.owner_accounts where owner_id = (select auth.uid())),
    true  -- no account row yet: treat as active (the trigger creates it on sign-up)
  );
$$;

-- What the app needs on every request to route the user: admin? suspended? two-factor done?
create or replace function public.current_account()
returns table (is_super_admin boolean, status public.owner_status, aal text)
language sql stable security definer set search_path = '' as $$
  select
    exists (select 1 from public.platform_admins where user_id = (select auth.uid())),
    coalesce((select a.status from public.owner_accounts a where a.owner_id = (select auth.uid())), 'active'::public.owner_status),
    coalesce((select auth.jwt()) ->> 'aal', 'aal1');
$$;

-- Raises unless the caller is a super admin with a two-factor (aal2) session.
create or replace function public.assert_super_admin()
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.platform_admins where user_id = (select auth.uid())) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if coalesce((select auth.jwt()) ->> 'aal', 'aal1') <> 'aal2' then
    raise exception 'two-factor login required' using errcode = '42501';
  end if;
end $$;

-- ---------- owner RLS policies: also require an active (not suspended) account ----------
alter policy "owners: read own" on public.owners
  using (id = (select auth.uid()));  -- unchanged: a suspended owner can still see who they are
alter policy "owners: update own" on public.owners
  using (id = (select auth.uid()) and (select public.owner_is_active()))
  with check (id = (select auth.uid()) and (select public.owner_is_active()));

alter policy "properties: own rows" on public.properties
  using (owner_id = (select auth.uid()) and (select public.owner_is_active()))
  with check (owner_id = (select auth.uid()) and (select public.owner_is_active()));

alter policy "units: own rows" on public.units
  using (owner_id = (select auth.uid()) and (select public.owner_is_active()))
  with check (
    owner_id = (select auth.uid()) and (select public.owner_is_active())
    and exists (select 1 from public.properties p where p.id = property_id and p.owner_id = (select auth.uid()))
  );

alter policy "tenants: own rows" on public.tenants
  using (owner_id = (select auth.uid()) and (select public.owner_is_active()))
  with check (
    owner_id = (select auth.uid()) and (select public.owner_is_active())
    and exists (select 1 from public.units u where u.id = unit_id and u.owner_id = (select auth.uid()))
  );

alter policy "rent_records: own rows" on public.rent_records
  using (owner_id = (select auth.uid()) and (select public.owner_is_active()))
  with check (
    owner_id = (select auth.uid()) and (select public.owner_is_active())
    and exists (select 1 from public.tenants t where t.id = tenant_id and t.owner_id = (select auth.uid()))
  );

alter policy "message_logs: own rows" on public.message_logs
  using (owner_id = (select auth.uid()) and (select public.owner_is_active()))
  with check (
    owner_id = (select auth.uid()) and (select public.owner_is_active())
    and exists (select 1 from public.tenants t where t.id = tenant_id and t.owner_id = (select auth.uid()))
  );

-- ---------- super-admin read functions (counts only) ----------

-- One row per owner (platform admins excluded).
create or replace function public.admin_owner_overview()
returns table (
  owner_id         uuid,
  full_name        text,
  email            text,
  phone            text,
  status           public.owner_status,
  plan             text,
  trial_ends_at    date,
  notes            text,
  joined_at        timestamptz,
  last_sign_in_at  timestamptz,
  properties       integer,
  units            integer,
  active_tenants   integer,
  has_upi_id       boolean
)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  perform public.assert_super_admin();
  return query
  select
    o.id, o.full_name, u.email::text, o.phone,
    a.status, a.plan, a.trial_ends_at, a.notes,
    o.created_at, u.last_sign_in_at,
    (select count(*)::int from public.properties p where p.owner_id = o.id),
    (select count(*)::int from public.units un where un.owner_id = o.id),
    (select count(*)::int from public.tenants t where t.owner_id = o.id and t.status = 'active'),
    o.upi_id is not null
  from public.owners o
  join auth.users u on u.id = o.id
  join public.owner_accounts a on a.owner_id = o.id
  where not exists (select 1 from public.platform_admins pa where pa.user_id = o.id)
  order by o.created_at desc;
end $$;

-- Per property of one owner: units, active tenants, occupancy and this month's money totals.
create or replace function public.admin_owner_properties(p_owner_id uuid)
returns table (
  property_id     uuid,
  name            text,
  type            public.property_type,
  units           integer,
  active_tenants  integer,
  occupancy_pct   integer,
  expected        numeric,
  collected       numeric,
  paid_count      integer,
  unpaid_count    integer
)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_period date := date_trunc('month', (now() at time zone 'Asia/Kolkata'))::date;
begin
  perform public.assert_super_admin();
  return query
  with u as (
    select un.property_id, count(*)::int as n
    from public.units un where un.owner_id = p_owner_id group by un.property_id
  ), t as (
    select un.property_id, count(*)::int as n
    from public.tenants tn join public.units un on un.id = tn.unit_id
    where tn.owner_id = p_owner_id and tn.status = 'active' group by un.property_id
  ), r as (
    select un.property_id,
           sum(rr.amount_due + rr.extra_charges) as expected,
           sum(case when rr.status = 'paid' then coalesce(rr.paid_amount, rr.amount_due + rr.extra_charges) else 0 end) as collected,
           count(*) filter (where rr.status = 'paid')::int as paid_count,
           count(*) filter (where rr.status <> 'paid')::int as unpaid_count
    from public.rent_records rr
    join public.tenants tn on tn.id = rr.tenant_id
    join public.units un on un.id = tn.unit_id
    where rr.owner_id = p_owner_id and rr.period = v_period
    group by un.property_id
  )
  select p.id, p.name, p.type,
         coalesce(u.n, 0), coalesce(t.n, 0),
         case when coalesce(u.n, 0) = 0 then 0 else round(100.0 * coalesce(t.n, 0) / u.n)::int end,
         coalesce(r.expected, 0), coalesce(r.collected, 0),
         coalesce(r.paid_count, 0), coalesce(r.unpaid_count, 0)
  from public.properties p
  left join u on u.property_id = p.id
  left join t on t.property_id = p.id
  left join r on r.property_id = p.id
  where p.owner_id = p_owner_id
  order by p.created_at;
end $$;

create or replace function public.admin_recent_actions(p_limit integer default 50)
returns table (id bigint, admin_email text, action text, owner_id uuid, owner_name text, details jsonb, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  perform public.assert_super_admin();
  return query
  select l.id, au.email::text, l.action, l.owner_id, o.full_name, l.details, l.created_at
  from public.admin_audit_log l
  join auth.users au on au.id = l.admin_id
  left join public.owners o on o.id = l.owner_id
  order by l.created_at desc
  limit least(greatest(p_limit, 1), 200);
end $$;

-- ---------- super-admin write functions (each one is logged) ----------

create or replace function public.admin_set_owner_status(p_owner_id uuid, p_status public.owner_status)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.assert_super_admin();
  update public.owner_accounts set status = p_status where owner_id = p_owner_id;
  if not found then raise exception 'owner not found' using errcode = 'P0002'; end if;
  insert into public.admin_audit_log (admin_id, action, owner_id, details)
  values ((select auth.uid()), 'set_status', p_owner_id, jsonb_build_object('status', p_status));
end $$;

create or replace function public.admin_update_owner_account(
  p_owner_id uuid, p_plan text, p_trial_ends_at date, p_notes text
)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.assert_super_admin();
  update public.owner_accounts
     set plan = coalesce(nullif(trim(p_plan), ''), plan),
         trial_ends_at = p_trial_ends_at,
         notes = nullif(trim(p_notes), '')
   where owner_id = p_owner_id;
  if not found then raise exception 'owner not found' using errcode = 'P0002'; end if;
  insert into public.admin_audit_log (admin_id, action, owner_id, details)
  values ((select auth.uid()), 'update_account', p_owner_id,
          jsonb_build_object('plan', p_plan, 'trial_ends_at', p_trial_ends_at));
end $$;

-- Called by the server after it invites an owner with the secret key, so the invite is logged.
create or replace function public.admin_log_invite(p_owner_id uuid, p_email text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.assert_super_admin();
  insert into public.admin_audit_log (admin_id, action, owner_id, details)
  values ((select auth.uid()), 'invite', p_owner_id, jsonb_build_object('email', p_email));
end $$;

-- ---------- grants: functions are callable only by signed-in users, and check the role inside ----------
revoke all on function public.is_super_admin() from public, anon;
revoke all on function public.owner_is_active() from public, anon;
revoke all on function public.current_account() from public, anon;
revoke all on function public.assert_super_admin() from public, anon;
revoke all on function public.admin_owner_overview() from public, anon;
revoke all on function public.admin_owner_properties(uuid) from public, anon;
revoke all on function public.admin_recent_actions(integer) from public, anon;
revoke all on function public.admin_set_owner_status(uuid, public.owner_status) from public, anon;
revoke all on function public.admin_update_owner_account(uuid, text, date, text) from public, anon;
revoke all on function public.admin_log_invite(uuid, text) from public, anon;
revoke all on function public.handle_new_owner() from public, anon, authenticated;

grant execute on function public.is_super_admin() to authenticated;
grant execute on function public.owner_is_active() to authenticated;
grant execute on function public.current_account() to authenticated;
grant execute on function public.assert_super_admin() to authenticated;
grant execute on function public.admin_owner_overview() to authenticated;
grant execute on function public.admin_owner_properties(uuid) to authenticated;
grant execute on function public.admin_recent_actions(integer) to authenticated;
grant execute on function public.admin_set_owner_status(uuid, public.owner_status) to authenticated;
grant execute on function public.admin_update_owner_account(uuid, text, date, text) to authenticated;
grant execute on function public.admin_log_invite(uuid, text) to authenticated;

-- =============================================================
-- One-time, by hand, in the SQL editor of each project (not part of the migration):
--   1. Log in to the app once with your own email so your auth user exists.
--   2. insert into public.platform_admins (user_id)
--      select id from auth.users where email = 'you@example.com';
--   3. Open /admin and enrol an authenticator app (two-factor) when asked.
-- =============================================================
