-- Gutterpunk Books & Co: orders recorded from Square, stock lowered after payment
-- Run once in Supabase: SQL Editor > New query > paste > Run. Safe to re-run.

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  square_order_id text not null unique,
  square_payment_id text,
  status text not null default 'paid',
  total numeric(10,2) not null default 0,
  currency text not null default 'USD',
  buyer_email text,
  shipping_address jsonb,
  items jsonb not null default '[]'::jsonb,   -- [{ kind, id, name, quantity, price }]
  environment text not null default 'sandbox',
  fulfilled boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists orders_created_at_idx on public.orders (created_at desc);

-- Orders hold customer emails and addresses: no public access at all.
-- Only the server (service role key) reads and writes this table.
alter table public.orders enable row level security;

-- Records an order once and lowers stock for each item.
-- Returns false if this Square order was already recorded (Square can send the same event more than once).
create or replace function public.record_order(p jsonb)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  item jsonb;
  inserted_id uuid;
begin
  insert into public.orders (square_order_id, square_payment_id, total, currency, buyer_email,
                             shipping_address, items, environment)
  values (p->>'square_order_id', p->>'square_payment_id', (p->>'total')::numeric,
          coalesce(p->>'currency', 'USD'), p->>'buyer_email', p->'shipping_address',
          coalesce(p->'items', '[]'::jsonb), coalesce(p->>'environment', 'sandbox'))
  on conflict (square_order_id) do nothing
  returning id into inserted_id;

  if inserted_id is null then
    return false;
  end if;

  for item in select * from jsonb_array_elements(coalesce(p->'items', '[]'::jsonb)) loop
    if item->>'kind' = 'book' then
      update public.books
        set quantity = greatest(quantity - (item->>'quantity')::int, 0)
        where id = (item->>'id')::uuid;
    elsif item->>'kind' = 'product' then
      update public.merch
        set quantity = greatest(quantity - (item->>'quantity')::int, 0)
        where id = (item->>'id')::uuid;
    end if;
  end loop;

  return true;
end $$;

revoke all on function public.record_order(jsonb) from public, anon, authenticated;

-- Hide books that sold out (merch variants show as "sold out" on the site instead)
create or replace function public.hide_sold_out_books()
returns trigger language plpgsql as $$
begin
  if new.quantity <= 0 then new.available := false; end if;
  return new;
end $$;

drop trigger if exists books_hide_sold_out on public.books;
create trigger books_hide_sold_out
  before update of quantity on public.books
  for each row execute function public.hide_sold_out_books();
