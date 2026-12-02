import { serviceClient, requireAdmin, send } from './_lib.js'

// POST /api/admin
//   { action: 'upsert', table: 'books' | 'merch', rows: [...] }   insert or update by sku
//   { action: 'setCovers', updates: [{ id, cover_url }] }            bulk cover fix

const BOOK_FIELDS = ['sku', 'isbn', 'title', 'author', 'price', 'condition', 'format', 'genre',
  'description', 'cover_url', 'featured', 'staff_note', 'quantity', 'date_added', 'available']
const MERCH_FIELDS = ['item_id', 'sku', 'name', 'variant', 'type', 'artist', 'format',
  'description', 'price', 'quantity', 'image_url', 'featured', 'date_added', 'available']
const REQUIRED: Record<string, string[]> = {
  books: ['sku', 'title', 'author', 'price'],
  merch: ['item_id', 'sku', 'name', 'type', 'price'],
}
const MAX_ROWS = 1000

function toBool(v: unknown, fallback: boolean) {
  if (v === undefined || v === null || v === '') return fallback
  return ['true', '1', 'yes', 'y', 'x'].includes(String(v).trim().toLowerCase())
}

function clean(row: Record<string, unknown>, fields: string[]) {
  const out: Record<string, unknown> = {}
  for (const f of fields) {
    if (!(f in row)) continue
    const raw = row[f]
    const v = typeof raw === 'string' ? raw.trim() : raw
    if (f === 'price') out.price = Number(String(v).replace(/[$,]/g, ''))
    else if (f === 'quantity') out.quantity = v === '' || v == null ? 1 : parseInt(String(v), 10)
    else if (f === 'featured') out.featured = toBool(v, false)
    else if (f === 'available') out.available = toBool(v, true)
    else if (f === 'date_added') { if (v) out.date_added = v }
    else out[f] = v === '' ? null : v
  }
  return out
}

function validate(row: Record<string, unknown>, table: string) {
  for (const f of REQUIRED[table]) {
    if (row[f] === undefined || row[f] === null || row[f] === '') return `missing ${f}`
  }
  if (!Number.isFinite(row.price) || (row.price as number) < 0) return 'bad price'
  if ('quantity' in row && (!Number.isInteger(row.quantity) || (row.quantity as number) < 0)) return 'bad quantity'
  return null
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') return send(res, 405, { error: 'POST only' })
  let db
  try { db = serviceClient() } catch (e: any) { return send(res, 500, { error: e.message }) }
  const admin = await requireAdmin(req, db)
  if (!admin) return send(res, 401, { error: 'Not authorized' })

  const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {}

  if (body.action === 'upsert') {
    const table = body.table
    if (table !== 'books' && table !== 'merch') return send(res, 400, { error: 'bad table' })
    const rows: Record<string, unknown>[] = Array.isArray(body.rows) ? body.rows : []
    if (!rows.length || rows.length > MAX_ROWS) return send(res, 400, { error: `send 1-${MAX_ROWS} rows` })

    const fields = table === 'books' ? BOOK_FIELDS : MERCH_FIELDS
    const good: Record<string, unknown>[] = []
    const errors: { row: number; sku: unknown; error: string }[] = []
    rows.forEach((r, i) => {
      const c = clean(r, fields)
      const err = validate(c, table)
      if (err) errors.push({ row: i + 1, sku: r.sku, error: err })
      else good.push(c)
    })

    if (good.length) {
      const { error } = await db.from(table).upsert(good, { onConflict: 'sku' })
      if (error) return send(res, 400, { error: error.message, errors })
    }
    return send(res, 200, { saved: good.length, errors })
  }

  if (body.action === 'setCovers') {
    const updates: { id: string; cover_url: string }[] = Array.isArray(body.updates) ? body.updates : []
    let saved = 0
    for (const u of updates.slice(0, MAX_ROWS)) {
      if (!u.id || !u.cover_url) continue
      const { error } = await db.from('books').update({ cover_url: u.cover_url }).eq('id', u.id)
      if (!error) saved++
    }
    return send(res, 200, { saved })
  }

  if (body.action === 'listOrders') {
    const { data, error } = await db.from('orders')
      .select('*').order('created_at', { ascending: false }).limit(200)
    if (error) return send(res, 500, { error: error.message })
    return send(res, 200, { orders: data })
  }

  if (body.action === 'setFulfilled') {
    if (!body.id) return send(res, 400, { error: 'missing id' })
    const { error } = await db.from('orders').update({ fulfilled: !!body.fulfilled }).eq('id', body.id)
    if (error) return send(res, 500, { error: error.message })
    return send(res, 200, { ok: true })
  }

  return send(res, 400, { error: 'unknown action' })
}
