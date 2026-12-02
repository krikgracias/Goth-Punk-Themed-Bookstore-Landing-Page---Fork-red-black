import { createHmac, timingSafeEqual } from 'node:crypto'
import { serviceClient, send, squareHost } from './_lib.js'

// POST /api/square-webhook
// Square calls this when a payment changes. On a COMPLETED payment it records the order
// and lowers stock for each item, using the metadata /api/checkout put on each line item.
//
// Square Developer Console > Webhooks > Subscriptions:
//   URL:    https://<your domain>/api/square-webhook
//   Events: payment.created, payment.updated
// Then copy that subscription's Signature key into Vercel as SQUARE_WEBHOOK_SIGNATURE_KEY.

async function readRaw(req: any): Promise<string> {
  const chunks: Buffer[] = []
  for await (const chunk of req) chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk)
  return Buffer.concat(chunks).toString('utf8')
}

function validSignature(raw: string, header: string, url: string, key: string) {
  const expected = createHmac('sha256', key).update(url + raw).digest('base64')
  const a = Buffer.from(expected)
  const b = Buffer.from(header || '')
  return a.length === b.length && timingSafeEqual(a, b)
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') return send(res, 405, { error: 'POST only' })

  const key = process.env.SQUARE_WEBHOOK_SIGNATURE_KEY
  const token = process.env.SQUARE_ACCESS_TOKEN
  if (!key || !token) return send(res, 503, { error: 'Webhook not configured' })

  const raw = await readRaw(req)
  const site = (process.env.SITE_URL || `https://${req.headers.host}`).trim().replace(/\/+$/, '')
  const url = process.env.SQUARE_WEBHOOK_URL || `${site}/api/square-webhook`
  if (!validSignature(raw, String(req.headers['x-square-hmacsha256-signature'] || ''), url, key)) {
    console.error('Square webhook: bad signature. Check SQUARE_WEBHOOK_SIGNATURE_KEY and that the subscription URL is exactly', url)
    return send(res, 401, { error: 'Bad signature' })
  }

  let event: any
  try { event = JSON.parse(raw) } catch { return send(res, 400, { error: 'Bad JSON' }) }

  const payment = event?.data?.object?.payment
  if (!payment || payment.status !== 'COMPLETED' || !payment.order_id) {
    return send(res, 200, { ignored: true })
  }

  // Load the order to see which items were bought
  const r = await fetch(`${squareHost()}/v2/orders/${payment.order_id}`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  const data: any = await r.json().catch(() => ({}))
  if (!r.ok || !data.order) {
    console.error('Square webhook: could not load order', payment.order_id, JSON.stringify(data.errors || data))
    return send(res, 502, { error: 'Could not load order' }) // non-2xx makes Square retry
  }

  const items = (data.order.line_items || []).map((li: any) => ({
    kind: li.metadata?.kind || null,
    id: li.metadata?.id || null,
    name: li.name,
    quantity: parseInt(li.quantity, 10) || 1,
    price: (li.base_price_money?.amount || 0) / 100,
  }))

  const db = serviceClient()
  const { data: isNew, error } = await db.rpc('record_order', {
    p: {
      square_order_id: payment.order_id,
      square_payment_id: payment.id,
      total: (payment.amount_money?.amount || data.order.total_money?.amount || 0) / 100,
      currency: payment.amount_money?.currency || 'USD',
      buyer_email: payment.buyer_email_address || null,
      shipping_address: payment.shipping_address || null,
      items,
      environment: process.env.SQUARE_ENV === 'production' ? 'production' : 'sandbox',
    },
  })
  if (error) {
    console.error('Square webhook: record_order failed', error.message)
    return send(res, 500, { error: 'Could not record order' })
  }
  return send(res, 200, { recorded: isNew })
}
