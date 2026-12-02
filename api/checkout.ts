import { randomUUID } from 'node:crypto'
import { serviceClient, send } from './_lib.js'

// POST /api/checkout  { items: [{ kind: 'book' | 'product', id, quantity }] }
// Prices and stock are read from the database here, never trusted from the browser.
// Returns { url } for a Square-hosted checkout page.

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') return send(res, 405, { error: 'POST only' })

  const token = process.env.SQUARE_ACCESS_TOKEN
  const locationId = process.env.SQUARE_LOCATION_ID
  if (!token || !locationId) return send(res, 503, { error: 'Checkout is not set up yet.' })
  const host = process.env.SQUARE_ENV === 'production'
    ? 'https://connect.squareup.com'
    : 'https://connect.squareupsandbox.com'

  const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {}
  const items: { kind: string; id: string; quantity: number }[] = Array.isArray(body.items) ? body.items : []
  if (!items.length || items.length > 50) return send(res, 400, { error: 'Cart is empty.' })

  const db = serviceClient()
  const bookIds = items.filter(i => i.kind === 'book').map(i => i.id)
  const productIds = items.filter(i => i.kind === 'product').map(i => i.id)

  const [books, products] = await Promise.all([
    bookIds.length
      ? db.from('books').select('id, title, author, price, quantity, available').in('id', bookIds)
      : Promise.resolve({ data: [] as any[], error: null }),
    productIds.length
      ? db.from('merch').select('id, name, variant, price, quantity, available').in('id', productIds)
      : Promise.resolve({ data: [] as any[], error: null }),
  ])
  if (books.error || products.error) return send(res, 500, { error: 'Could not load cart items.' })

  const lineItems = []
  for (const item of items) {
    const qty = Math.max(1, Math.floor(Number(item.quantity) || 1))
    const row = item.kind === 'book'
      ? books.data!.find(b => b.id === item.id)
      : products.data!.find(p => p.id === item.id)
    if (!row || !row.available) return send(res, 409, { error: 'An item in your cart is no longer available.' })
    if (row.quantity < qty) return send(res, 409, { error: `Only ${row.quantity} left of one item in your cart.` })
    const name = item.kind === 'book'
      ? `${row.title} (${row.author})`
      : row.variant ? `${row.name} - ${row.variant}` : row.name
    lineItems.push({
      name: name.slice(0, 255),
      quantity: String(qty),
      base_price_money: { amount: Math.round(Number(row.price) * 100), currency: 'USD' },
      // Read back by /api/square-webhook to lower stock after payment
      metadata: { kind: item.kind, id: item.id },
    })
  }

  const origin = (process.env.SITE_URL || `https://${req.headers.host}`).trim().replace(/\/+$/, '')
  const sq = await fetch(`${host}/v2/online-checkout/payment-links`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      idempotency_key: randomUUID(),
      order: { location_id: locationId, line_items: lineItems },
      checkout_options: { redirect_url: `${origin}/cart?paid=1`, ask_for_shipping_address: true },
    }),
  })
  const data: any = await sq.json().catch(() => ({}))
  if (!sq.ok || !data.payment_link?.url) {
    console.error('Square error', sq.status, JSON.stringify(data.errors || data))
    return send(res, 502, { error: 'Payment provider error. Try again in a minute.' })
  }
  return send(res, 200, { url: data.payment_link.url })
}
