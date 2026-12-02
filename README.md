# Gutter Punk Books & Co

Store site: React + Vite + Tailwind, Supabase database, Vercel hosting, Square checkout.

## Pages

| Path | What |
|---|---|
| `/` | Hero, Staff Picks, Fresh Arrivals, Browse the Chaos (genre tiles with live counts), Merch Table, Manifesto, mailing list |
| `/books` | Full catalog. Search, genre/condition/format filters, sort, 24 per page. Filters live in the URL (`/books?genre=Horror&sort=newest`) |
| `/books/:id` | Book detail |
| `/merch` | Merch by type (`/merch?type=Shirt`), size/color picker |
| `/cart` | Cart, Square checkout |
| `/admin` | Back room: CSV import, add one book, fix missing covers |

## One-time setup

1. **Database.** Supabase > SQL Editor > paste `supabase/migrations/001_inventory_merch.sql` > Run.
   Adds the new book columns and the `products` table, and locks the tables so the public key can only read inventory and sign up for the newsletter.
2. **Admin login.** Supabase > Authentication > Users > Add user (email + password).
   Then Authentication > Sign In / Providers: turn off "Allow new users to sign up".
3. **Vercel environment variables** (Project > Settings > Environment Variables). See `.env.example`.

   | Name | Where to find it |
   |---|---|
   | `VITE_SUPABASE_URL` | Supabase > Project Settings > API |
   | `VITE_SUPABASE_ANON_KEY` | same page, publishable/anon key |
   | `SUPABASE_SERVICE_ROLE_KEY` | same page, secret/service_role key. Server only, never prefix with `VITE_` |
   | `ADMIN_EMAILS` | your admin login email (comma-separate for more than one) |
   | `SQUARE_ACCESS_TOKEN` | Square Developer Dashboard > your app > Credentials |
   | `SQUARE_LOCATION_ID` | Square Developer Dashboard > Locations |
   | `SQUARE_ENV` | `sandbox` while testing, `production` when live |
   | `SITE_URL` | e.g. `https://gutterpunkbooks.com` (where Square sends buyers after paying) |

4. **Load inventory.** Go to `/admin` > Import CSV and upload `data/demo/demo_books.csv`, then `data/demo/demo_merch.csv`.

## CSV format

Rows are matched by `sku`. Re-uploading a file updates existing rows and adds new ones. Set `available` to `false` to hide an item without deleting it.

**Books** (`data/demo/demo_books.csv`): required `sku, title, author, price`. Optional `isbn, condition, format, genre, description, cover_url, featured, staff_note, quantity, date_added, available`.
- `featured=true` puts a book in Staff Picks; `staff_note` shows on the card.
- `date_added` drives Fresh Arrivals and the "Fresh Cut" badge (last 30 days).

**Merch** (`data/demo/demo_merch.csv`): one row per variant. Required `item_id, sku, name, type, price`. Optional `variant, artist, format, description, quantity, image_url, featured, date_added, available`.
- Rows with the same `item_id` become one product with a size/color picker.
- `type` is one of Shirt, Hoodie, Sticker, Bag, Album, Patch, Pin, Mug, Zine (new types also work).

Allowed genres, conditions and formats are in `src/lib/catalog.ts`.

## Checkout

`/api/checkout` reads prices and stock from the database (never from the browser) and creates a Square-hosted payment link. Square handles card entry, shipping address, and receipts.
Not yet automated: lowering stock after a sale. Until a Square webhook is added, adjust `quantity` by re-importing or editing in Supabase.

## Local dev

```
npm install
cp .env.example .env.local   # fill in values
npm run dev                  # site only
npx vercel dev               # site + /api functions
```
