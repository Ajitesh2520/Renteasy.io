-- =============================================================
-- Rent Manager MVP — initial schema
-- Run once in Supabase: Dashboard → SQL Editor → paste → Run
-- (or `supabase db push` if you use the Supabase CLI)
-- =============================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------- Enums ----------
create type public.property_type as enum ('building', 'pg');
create type public.unit_kind     as enum ('flat', 'room', 'bed', 'shop', 'other');
create type public.tenant_status as enum ('active', 'moved_out');
create type public.rent_status   as enum ('pending', 'reminded', 'requested', 'claimed', 'paid');
create type public.payment_mode  as enum ('upi', 'cash', 'bank', 'other');
create type public.message_kind  as enum ('reminder', 'collection');

-- ---------- Helpers ----------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- 32-char URL-safe random token for tenant dues links
create or replace function public.new_dues_token()
returns text language sql volatile as $$
  select translate(encode(extensions.gen_random_bytes(24), 'base64'), '+/=', '-_');
$$;

-- ---------- owners ----------
create table public.owners (
  id              uuid primary key references auth.users (id) on delete cascade,
  full_name       text not null default '',
  phone           text,
  upi_id          text check (upi_id is null or upi_id ~ '^[A-Za-z0-9._-]{2,255}@[A-Za-z]{2,64}$'),
  upi_payee_name  text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- Create an owners row automatically when someone signs up
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.owners (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''));
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- properties ----------
create table public.properties (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references public.owners (id) on delete cascade,
  name        text not null check (length(trim(name)) > 0),
  type        public.property_type not null default 'building',
  address     text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index properties_owner_idx on public.properties (owner_id);

-- ---------- units (flat / room / bed) ----------
create table public.units (
  id            uuid primary key default gen_random_uuid(),
  owner_id      uuid not null default auth.uid() references public.owners (id) on delete cascade,
  property_id   uuid not null references public.properties (id) on delete cascade,
  label         text not null check (length(trim(label)) > 0),
  kind          public.unit_kind not null default 'flat',
  default_rent  numeric(10, 2) check (default_rent is null or default_rent >= 0),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (property_id, label)
);
create index units_owner_idx on public.units (owner_id);
create index units_property_idx on public.units (property_id);

-- ---------- tenants ----------
create table public.tenants (
  id             uuid primary key default gen_random_uuid(),
  owner_id       uuid not null default auth.uid() references public.owners (id) on delete cascade,
  unit_id        uuid not null references public.units (id) on delete restrict,
  full_name      text not null check (length(trim(full_name)) > 0),
  phone          text not null check (phone ~ '^\+?[0-9]{10,15}$'),
  rent_amount    numeric(10, 2) not null check (rent_amount > 0),
  due_day        smallint not null default 5 check (due_day between 1 and 28),
  deposit        numeric(10, 2) not null default 0 check (deposit >= 0),
  move_in_date   date not null default current_date,
  move_out_date  date,
  status         public.tenant_status not null default 'active',
  dues_token     text not null unique default public.new_dues_token(),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  check (move_out_date is null or move_out_date >= move_in_date)
);
create index tenants_owner_idx on public.tenants (owner_id);
create index tenants_unit_idx on public.tenants (unit_id);
-- At most one active tenant per unit (a PG bed = one unit)
create unique index tenants_one_active_per_unit on public.tenants (unit_id) where status = 'active';

-- ---------- rent_records (one per tenant per month) ----------
create table public.rent_records (
  id             uuid primary key default gen_random_uuid(),
  owner_id       uuid not null default auth.uid() references public.owners (id) on delete cascade,
  tenant_id      uuid not null references public.tenants (id) on delete cascade,
  period         date not null check (extract(day from period) = 1),  -- first day of the month
  due_date       date not null,
  amount_due     numeric(10, 2) not null check (amount_due >= 0),
  extra_charges  numeric(10, 2) not null default 0 check (extra_charges >= 0),
  extra_note     text,
  status         public.rent_status not null default 'pending',
  paid_amount    numeric(10, 2) check (paid_amount is null or paid_amount >= 0),
  paid_on        date,
  payment_mode   public.payment_mode,
  proof_path     text,           -- storage path in the payment-proofs bucket
  claimed_at     timestamptz,    -- when the tenant said "I've paid"
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (tenant_id, period)
);
create index rent_records_owner_period_idx on public.rent_records (owner_id, period);

-- ---------- message_logs ----------
create table public.message_logs (
  id              uuid primary key default gen_random_uuid(),
  owner_id        uuid not null default auth.uid() references public.owners (id) on delete cascade,
  tenant_id       uuid not null references public.tenants (id) on delete cascade,
  rent_record_id  uuid references public.rent_records (id) on delete set null,
  kind            public.message_kind not null,
  channel         text not null default 'whatsapp_link',
  sent_at         timestamptz not null default now()
);
create index message_logs_owner_idx on public.message_logs (owner_id, sent_at desc);

-- ---------- updated_at triggers ----------
create trigger owners_updated_at       before update on public.owners       for each row execute function public.set_updated_at();
create trigger properties_updated_at   before update on public.properties   for each row execute function public.set_updated_at();
create trigger units_updated_at        before update on public.units        for each row execute function public.set_updated_at();
create trigger tenants_updated_at      before update on public.tenants      for each row execute function public.set_updated_at();
create trigger rent_records_updated_at before update on public.rent_records for each row execute function public.set_updated_at();

-- =============================================================
-- Row-level security: an owner only ever sees their own rows,
-- and can only attach children to parents they own.
-- =============================================================
alter table public.owners       enable row level security;
alter table public.properties   enable row level security;
alter table public.units        enable row level security;
alter table public.tenants      enable row level security;
alter table public.rent_records enable row level security;
alter table public.message_logs enable row level security;

create policy "owners: read own"   on public.owners for select to authenticated using (id = (select auth.uid()));
create policy "owners: update own" on public.owners for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "properties: own rows" on public.properties for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy "units: own rows" on public.units for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (
    owner_id = (select auth.uid())
    and exists (select 1 from public.properties p where p.id = property_id and p.owner_id = (select auth.uid()))
  );

create policy "tenants: own rows" on public.tenants for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (
    owner_id = (select auth.uid())
    and exists (select 1 from public.units u where u.id = unit_id and u.owner_id = (select auth.uid()))
  );

create policy "rent_records: own rows" on public.rent_records for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (
    owner_id = (select auth.uid())
    and exists (select 1 from public.tenants t where t.id = tenant_id and t.owner_id = (select auth.uid()))
  );

create policy "message_logs: own rows" on public.message_logs for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (
    owner_id = (select auth.uid())
    and exists (select 1 from public.tenants t where t.id = tenant_id and t.owner_id = (select auth.uid()))
  );

-- =============================================================
-- Functions
-- =============================================================

-- Create this month's rent records for the logged-in owner's active tenants.
-- Runs as the caller, so RLS still applies. Safe to call repeatedly.
create or replace function public.generate_rent_records(p_period date default date_trunc('month', current_date)::date)
returns integer language plpgsql security invoker set search_path = '' as $$
declare
  v_period date := date_trunc('month', p_period)::date;
  v_count  integer;
begin
  insert into public.rent_records (owner_id, tenant_id, period, due_date, amount_due)
  select t.owner_id, t.id, v_period,
         make_date(extract(year from v_period)::int, extract(month from v_period)::int, t.due_day),
         t.rent_amount
  from public.tenants t
  where t.owner_id = (select auth.uid())
    and t.status = 'active'
    and t.move_in_date <= (v_period + interval '1 month - 1 day')::date
  on conflict (tenant_id, period) do nothing;

  get diagnostics v_count = row_count;
  return v_count;
end $$;

-- Public, read-only view of ONE tenant's latest dues, looked up by their secret link token.
-- This is the only thing an anonymous visitor (the tenant) can read.
create or replace function public.get_dues(p_token text)
returns table (
  tenant_name     text,
  property_name   text,
  unit_label      text,
  period          date,
  due_date        date,
  amount_due      numeric,
  extra_charges   numeric,
  extra_note      text,
  status          public.rent_status,
  owner_name      text,
  upi_id          text,
  upi_payee_name  text
)
language sql stable security definer set search_path = '' as $$
  select t.full_name, p.name, u.label,
         r.period, r.due_date, r.amount_due, r.extra_charges, r.extra_note, r.status,
         o.full_name, o.upi_id, coalesce(o.upi_payee_name, o.full_name)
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

-- =============================================================
-- Storage: private bucket for tenants' payment screenshots.
-- Path convention: <owner_id>/<rent_record_id>.<ext>
-- Uploads happen through a server route (phase 5) using the secret key.
-- =============================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('payment-proofs', 'payment-proofs', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "payment-proofs: owner reads own" on storage.objects for select to authenticated
  using (bucket_id = 'payment-proofs' and (storage.foldername(name))[1] = (select auth.uid())::text);
