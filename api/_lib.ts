import { createClient, SupabaseClient } from '@supabase/supabase-js'

// Server-only helpers. Files starting with "_" are not exposed as routes by Vercel.

export function serviceClient(): SupabaseClient {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim()
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || '').trim()
  const missing = [!url && 'VITE_SUPABASE_URL', !key && 'SUPABASE_SERVICE_ROLE_KEY'].filter(Boolean)
  if (missing.length) {
    throw new Error(`Missing in this deployment (${process.env.VERCEL_ENV || 'unknown'}): ${missing.join(', ')}`)
  }
  return createClient(url, key, { auth: { persistSession: false } })
}

// Confirms the request comes from a signed-in Supabase user listed in ADMIN_EMAILS
export async function requireAdmin(req: any, db: SupabaseClient): Promise<string | null> {
  const header = String(req.headers?.authorization || '')
  const token = header.startsWith('Bearer ') ? header.slice(7) : ''
  if (!token) return null
  const { data, error } = await db.auth.getUser(token)
  const email = data?.user?.email?.toLowerCase()
  if (error || !email) return null
  const allowed = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map(e => e.trim().toLowerCase())
    .filter(Boolean)
  return allowed.includes(email) ? email : null
}

export function send(res: any, status: number, body: unknown) {
  res.status(status).setHeader('Content-Type', 'application/json')
  res.end(JSON.stringify(body))
}

export function squareHost() {
  return process.env.SQUARE_ENV === 'production'
    ? 'https://connect.squareup.com'
    : 'https://connect.squareupsandbox.com'
}
