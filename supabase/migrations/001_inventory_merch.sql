-- Gutter Punk Books & Co: inventory, merch, and security lockdown
-- Run once in Supabase: Dashboard > SQL Editor > New query > paste > Run.
-- Safe to re-run.

-- 1. Books: new columns used by CSV import, Staff Picks, and New Arrivals
alter table public.books add column if not exists sku text;
alter table public.books add column if not exists staff_note text;
alter table public.books add column if not exists quantity integer not null default 1;
alter table public.books add column if not exists date_added date;
alter table public.books add column if not exists featured boolean not null default false;
alter table public.books add column if not exists available boolean not null default true;

-- Existing books keep their real "added" date instead of all looking new today
update public.books
set date_added = coalesce(created_at::date, current_date)
where date_added is null;
alter table public.books alter column date_added set default current_date;
alter table public.books alter column date_added set not null;

-- Give existing books a SKU so every row can be updated by CSV later
update public.books
set sku = 'GP-B-LEGACY-' || substr(id::text, 1, 8)
where sku is null;

create unique index if not exists books_sku_key on public.books (sku);
create index if not exists books_genre_idx on public.books (genre);
create index if not exists books_date_added_idx on public.books (date_added desc);

-- 2. Merch: one row per sellable variant (shirt size, tote color, etc.)
--    item_id groups variants into one product, same idea as Square items/variations.
--    The old merch table was empty and had a different layout, so it is replaced.
--    This refuses to run if the old table has rows, so nothing is lost by accident.
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'merch' and column_name = 'item_id'
  ) then
    return; -- already the new layout
  end if;
  if exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'merch') then
    if (select count(*) from public.merch) > 0 then
      raise exception 'public.merch has rows. Back them up before running this script.';
    end if;
    drop table public.merch;
  end if;
end $$;

create table if not exists public.merch (
  id uuid primary key default gen_random_uuid(),
  item_id text not null,
  sku text not null unique,
  name text not null,
  variant text,
  type text not null,
  artist text,
  format text,
  description text,
  price numeric(10,2) not null check (price >= 0),
  quantity integer not null default 0 check (quantity >= 0),
  image_url text,
  featured boolean not null default false,
  date_added date not null default current_date,
  available boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists merch_item_id_idx on public.merch (item_id);
create index if not exists merch_type_idx on public.merch (type);

-- 3. Row level security
--    Public visitors can only READ available inventory and ADD a newsletter email.
--    All inventory writes go through /api/admin on Vercel with the service role key.
alter table public.books enable row level security;
alter table public.merch enable row level security;
alter table public.newsletter_subscribers enable row level security;

-- Drop every existing policy on these tables (removes the old "Anyone can insert/update" rules)
do $$
declare p record;
begin
  for p in
    select policyname, tablename from pg_policies
    where schemaname = 'public'
      and tablename in ('books', 'merch', 'newsletter_subscribers')
  loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
  end loop;
end $$;

create policy "public read available books" on public.books
  for select to anon, authenticated using (available = true);

create policy "public read available merch" on public.merch
  for select to anon, authenticated using (available = true);

create policy "public newsletter signup" on public.newsletter_subscribers
  for insert to anon, authenticated with check (true);
-- No select policy on newsletter_subscribers: emails are not readable with the public key.

-- 4. Check: should list exactly 3 policies
select tablename, policyname, cmd from pg_policies
where schemaname = 'public' order by tablename;
