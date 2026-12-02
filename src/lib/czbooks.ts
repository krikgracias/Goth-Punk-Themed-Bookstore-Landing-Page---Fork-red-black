import { GENRES } from './catalog'

// Converts a CZBooks collection export into rows the books import understands.
// CZBooks columns: ISBN, Title, Author, Publisher, Publication Year, Format, Genre,
// Series, Volume, Pages, Purchase Price, Rating, Status, Notes
// Headers arrive lowercased with spaces as underscores (purchase_price, publication_year).

type Row = Record<string, string>

export interface CzbooksOptions {
  pct: number        // selling price as % of purchase price
  min: number        // floor price, also used when purchase price is blank
  condition: string  // CZBooks has no condition column
}

export const isCzbooks = (fields: string[] = []) =>
  fields.includes('purchase_price') && !fields.includes('price')

const slug = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24)

function mapFormat(f: string) {
  if (/hard/i.test(f)) return 'Hardcover'
  if (/audio/i.test(f)) return 'Audiobook'
  if (/e-?book|kindle|digital/i.test(f)) return 'Ebook'
  return 'Paperback'
}

function mapGenre(g: string) {
  const match = GENRES.find(x => x.toLowerCase() === g.trim().toLowerCase())
  return match || g.trim() || 'Other'
}

export function priceFrom(paid: string, o: CzbooksOptions) {
  const n = parseFloat(String(paid || '').replace(/[$,]/g, ''))
  if (!Number.isFinite(n) || n <= 0) return o.min
  return Math.max(o.min, Math.round((n * o.pct) / 100 * 2) / 2)
}

export function fromCzbooks(rows: Row[], o: CzbooksOptions): { rows: Row[]; skipped: number } {
  const bySku = new Map<string, Row>()
  let skipped = 0

  for (const r of rows) {
    const title = (r.title || '').trim()
    const author = (r.author || '').trim()
    if (!title || /wish/i.test(r.status || '')) { skipped++; continue }

    const isbn = (r.isbn || '').replace(/[^0-9Xx]/g, '').toUpperCase()
    const sku = isbn ? `GP-B-${isbn}` : `GP-B-${slug(title)}-${slug(author)}`

    const existing = bySku.get(sku)
    if (existing) { existing.quantity = String(Number(existing.quantity) + 1); continue }

    const series = r.series ? `${r.series.trim()}${r.volume ? ` #${r.volume.trim()}` : ''}. ` : ''
    const details = [r.publisher, r.publication_year, r.pages && `${r.pages} pages`]
      .map(x => (x || '').trim()).filter(Boolean).join(', ')
    const description = `${series}${details}${details ? '.' : ''}`.trim()

    bySku.set(sku, {
      sku,
      isbn,
      title,
      author: author || 'Unknown',
      price: priceFrom(r.purchase_price, o).toFixed(2),
      condition: o.condition,
      format: mapFormat(r.format || ''),
      genre: mapGenre(r.genre || ''),
      description,
      // Open Library cover by ISBN; the site falls back to a placeholder if none exists
      cover_url: isbn ? `https://covers.openlibrary.org/b/isbn/${isbn}-L.jpg?default=false` : '',
      quantity: '1',
      available: 'true',
    })
  }
  return { rows: [...bySku.values()], skipped }
}
