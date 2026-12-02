import { useEffect, useMemo, useState } from 'react'
import Papa from 'papaparse'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { NavBar } from '../components/NavBar'
import { GENRES, CONDITIONS, FORMATS } from '../lib/catalog'
import { isCzbooks, fromCzbooks, CzbooksOptions } from '../lib/czbooks'

type Table = 'books' | 'merch'
type Row = Record<string, string>

const field = 'w-full bg-gray-900 border border-red-900 text-white py-2 px-3 text-sm focus:outline-none focus:border-red-500 rounded-none'
const label = 'block text-gray-500 text-xs uppercase tracking-wider mb-1'
const btn = 'w-full bg-red-700 hover:bg-red-600 text-white py-3 uppercase tracking-widest font-bold text-sm border border-red-500 disabled:opacity-50 transition-colors'
const btnAlt = 'w-full bg-gray-800 hover:bg-gray-700 text-white py-3 uppercase tracking-widest font-bold text-sm border border-gray-600 disabled:opacity-50 transition-colors'
const CHUNK = 500
const REQUIRED: Record<Table, string[]> = {
  books: ['sku', 'title', 'author', 'price'],
  merch: ['item_id', 'sku', 'name', 'type', 'price'],
}

// Calls the server-side admin API with the signed-in user's token
async function adminApi(session: Session, body: unknown) {
  const res = await fetch('/api/admin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
    body: JSON.stringify(body),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`)
  return data
}

const Login = () => {
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [err, setErr] = useState('')
  const signIn = async () => {
    setErr('')
    const { error } = await supabase.auth.signInWithPassword({ email, password: pw })
    if (error) setErr(error.message)
  }
  return (
    <div className="max-w-sm mx-auto px-4 py-24">
      <h1 className="text-2xl font-bold text-white uppercase tracking-widest mb-8 text-center" style={{ textShadow: '0 0 8px #ff0000' }}>
        Admin Access
      </h1>
      <input type="email" placeholder="EMAIL" value={email} onChange={e => setEmail(e.target.value)} className={field + ' mb-3'} />
      <input type="password" placeholder="PASSWORD" value={pw} onChange={e => setPw(e.target.value)}
        onKeyDown={e => e.key === 'Enter' && signIn()} className={field + ' mb-3'} />
      {err && <p className="text-red-500 text-xs uppercase tracking-wide mb-3">{err}</p>}
      <button onClick={signIn} className={btn}>Enter</button>
    </div>
  )
}

const emptyBook = {
  sku: '', title: '', author: '', isbn: '', price: '', condition: 'Good', genre: 'Fiction',
  format: 'Paperback', description: '', cover_url: '', staff_note: '', quantity: '1', featured: false,
}

const AddBook = ({ session }: { session: Session }) => {
  const [form, setForm] = useState({ ...emptyBook })
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)

  const onChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const t = e.target
    const value = t.type === 'checkbox' ? (t as HTMLInputElement).checked : t.value
    setForm(prev => ({ ...prev, [t.name]: value }))
  }

  const lookupIsbn = async (isbn: string) => {
    const clean = isbn.replace(/[^0-9Xx]/g, '')
    if (!clean) return
    try {
      const res = await fetch(`https://www.googleapis.com/books/v1/volumes?q=isbn:${clean}`)
      const info = (await res.json()).items?.[0]?.volumeInfo
      if (!info) return
      setForm(prev => ({
        ...prev,
        title: prev.title || info.title || '',
        author: prev.author || info.authors?.[0] || '',
        description: prev.description || info.description?.slice(0, 500) || '',
        cover_url: prev.cover_url || `https://covers.openlibrary.org/b/isbn/${clean}-L.jpg`,
      }))
    } catch { /* lookup is best effort */ }
  }

  const submit = async () => {
    if (!form.title || !form.author || !form.price) {
      setMsg({ ok: false, text: 'Title, author, and price are required.' })
      return
    }
    setBusy(true)
    const sku = form.sku || `GP-B-${Date.now().toString(36).toUpperCase()}`
    try {
      const r = await adminApi(session, { action: 'upsert', table: 'books', rows: [{ ...form, sku }] })
      if (r.errors?.length) throw new Error(r.errors[0].error)
      setMsg({ ok: true, text: `"${form.title}" saved as ${sku}.` })
      setForm({ ...emptyBook })
    } catch (e: any) {
      setMsg({ ok: false, text: e.message })
    }
    setBusy(false)
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4">
        <div><label className={label}>ISBN (auto-fills)</label>
          <input name="isbn" value={form.isbn} onChange={onChange} onBlur={e => lookupIsbn(e.target.value)} className={field} placeholder="978..." /></div>
        <div><label className={label}>SKU (blank = auto)</label>
          <input name="sku" value={form.sku} onChange={onChange} className={field} placeholder="GP-B-0001" /></div>
      </div>
      <div><label className={label}>Title *</label><input name="title" value={form.title} onChange={onChange} className={field} /></div>
      <div><label className={label}>Author *</label><input name="author" value={form.author} onChange={onChange} className={field} /></div>
      <div className="grid grid-cols-2 gap-4">
        <div><label className={label}>Price *</label>
          <input name="price" value={form.price} onChange={onChange} className={field} placeholder="7.50" type="number" step="0.01" /></div>
        <div><label className={label}>Copies</label>
          <input name="quantity" value={form.quantity} onChange={onChange} className={field} type="number" min="0" /></div>
      </div>
      <div className="grid grid-cols-3 gap-4">
        <div><label className={label}>Condition</label>
          <select name="condition" value={form.condition} onChange={onChange} className={field}>{CONDITIONS.map(c => <option key={c}>{c}</option>)}</select></div>
        <div><label className={label}>Format</label>
          <select name="format" value={form.format} onChange={onChange} className={field}>{FORMATS.map(f => <option key={f}>{f}</option>)}</select></div>
        <div><label className={label}>Genre</label>
          <select name="genre" value={form.genre} onChange={onChange} className={field}>{GENRES.map(g => <option key={g}>{g}</option>)}</select></div>
      </div>
      <div><label className={label}>Cover image URL</label><input name="cover_url" value={form.cover_url} onChange={onChange} className={field} placeholder="https://..." /></div>
      <div><label className={label}>Description</label>
        <textarea name="description" value={form.description} onChange={onChange} className={field + ' h-24 resize-none'} /></div>
      <div className="flex items-center gap-3">
        <input type="checkbox" name="featured" id="featured" checked={form.featured} onChange={onChange} className="w-4 h-4 accent-red-600" />
        <label htmlFor="featured" className="text-gray-400 text-sm uppercase tracking-wide cursor-pointer">Staff Pick</label>
      </div>
      {form.featured && (
        <div><label className={label}>Staff note</label>
          <textarea name="staff_note" value={form.staff_note} onChange={onChange} className={field + ' h-20 resize-none'} placeholder="Why you love it, in a sentence or two" /></div>
      )}
      {msg && <p className={`${msg.ok ? 'text-green-400' : 'text-red-500'} text-sm uppercase tracking-wide`}>{msg.text}</p>}
      <button onClick={submit} disabled={busy} className={btn}>{busy ? 'Saving...' : 'Save Book'}</button>
    </div>
  )
}

const ImportCsv = ({ session }: { session: Session }) => {
  const [rawRows, setRawRows] = useState<Row[]>([])
  const [czbooks, setCzbooks] = useState(false)
  const [cz, setCz] = useState<CzbooksOptions>({ pct: 50, min: 4, condition: 'Good' })
  const [fileName, setFileName] = useState('')
  const [table, setTable] = useState<Table>('books')
  const [progress, setProgress] = useState('')
  const [errors, setErrors] = useState<{ row: number; sku: unknown; error: string }[]>([])
  const [busy, setBusy] = useState(false)

  const onFile = (file: File) => {
    setErrors([]); setProgress('')
    Papa.parse<Row>(file, {
      header: true,
      skipEmptyLines: true,
      transformHeader: h => h.trim().toLowerCase().replace(/\s+/g, '_'),
      complete: result => {
        setFileName(file.name)
        setRawRows(result.data)
        setCzbooks(isCzbooks(result.meta.fields))
        setTable(result.meta.fields?.includes('item_id') ? 'merch' : 'books')
      },
    })
  }

  // CZBooks exports are converted in the browser before upload
  const { rows, skippedCz } = useMemo(() => {
    if (!czbooks || table !== 'books') return { rows: rawRows, skippedCz: 0 }
    const r = fromCzbooks(rawRows, cz)
    return { rows: r.rows, skippedCz: r.skipped }
  }, [rawRows, czbooks, cz, table])

  const missingCols = rows.length ? REQUIRED[table].filter(c => !(c in rows[0])) : []
  const columns = rows.length ? Object.keys(rows[0]) : []

  const run = async () => {
    setBusy(true); setErrors([])
    let saved = 0
    const errs: typeof errors = []
    try {
      for (let i = 0; i < rows.length; i += CHUNK) {
        setProgress(`Importing ${Math.min(i + CHUNK, rows.length)} of ${rows.length}...`)
        const r = await adminApi(session, { action: 'upsert', table, rows: rows.slice(i, i + CHUNK) })
        saved += r.saved
        errs.push(...(r.errors || []).map((e: any) => ({ ...e, row: e.row + i })))
      }
      setProgress(`Done. ${saved} saved, ${errs.length} skipped.`)
    } catch (e: any) {
      setProgress(`Stopped after ${saved} rows: ${e.message}`)
    }
    setErrors(errs)
    setBusy(false)
  }

  return (
    <div className="space-y-6">
      <p className="text-gray-400 text-sm">
        Upload a CSV. Rows are matched by <span className="text-white">sku</span>: an existing SKU is updated, a new SKU is added.
        Templates: <a className="text-red-400 underline" href="https://github.com/krikgracias/Goth-Punk-Themed-Bookstore-Landing-Page---Fork-red-black/tree/main/data/demo">data/demo</a> in the repo.
      </p>
      <input type="file" accept=".csv,text/csv" onChange={e => e.target.files?.[0] && onFile(e.target.files[0])}
        className="block w-full text-sm text-gray-400 file:mr-4 file:py-2 file:px-4 file:border file:border-red-700 file:bg-gray-900 file:text-white file:uppercase file:text-xs file:tracking-widest" />

      {rows.length > 0 && (
        <>
          <div className="flex flex-wrap gap-4 items-end">
            <div>
              <label className={label}>Import into</label>
              <select value={table} onChange={e => setTable(e.target.value as Table)} className={field}>
                <option value="books">Books</option>
                <option value="merch">Merch</option>
              </select>
            </div>
            <p className="text-gray-400 text-sm pb-2">
              {fileName}: <span className="text-white">{rawRows.length}</span> rows
              {czbooks && table === 'books' && <> → <span className="text-white">{rows.length}</span> listings{skippedCz > 0 && `, ${skippedCz} skipped (no title or wishlist)`}</>}
            </p>
          </div>

          {czbooks && table === 'books' && (
            <div className="border border-dashed border-red-800 p-4 space-y-4">
              <p className="text-white text-sm uppercase tracking-wide">CZBooks export detected</p>
              <p className="text-gray-400 text-xs">
                Selling price = purchase price x percent, rounded to the nearest $0.50, never below the minimum.
                Books with no purchase price get the minimum. Duplicate ISBNs become one listing with more copies.
                Notes and Rating stay private. Re-importing resets prices on matching books.
              </p>
              <div className="grid grid-cols-3 gap-4">
                <div><label className={label}>% of purchase price</label>
                  <input type="number" min="1" value={cz.pct} onChange={e => setCz({ ...cz, pct: Number(e.target.value) || 0 })} className={field} /></div>
                <div><label className={label}>Minimum price</label>
                  <input type="number" min="0" step="0.5" value={cz.min} onChange={e => setCz({ ...cz, min: Number(e.target.value) || 0 })} className={field} /></div>
                <div><label className={label}>Condition for all</label>
                  <select value={cz.condition} onChange={e => setCz({ ...cz, condition: e.target.value })} className={field}>
                    {CONDITIONS.map(c => <option key={c}>{c}</option>)}</select></div>
              </div>
            </div>
          )}

          {missingCols.length > 0 && (
            <p className="text-red-500 text-sm uppercase tracking-wide">Missing required columns: {missingCols.join(', ')}</p>
          )}

          <div className="overflow-x-auto border border-red-900">
            <table className="text-xs text-left w-full">
              <thead className="bg-gray-900 text-gray-400 uppercase">
                <tr>{(czbooks && table === 'books' ? ['sku', 'title', 'author', 'price', 'format', 'genre', 'description'] : columns.slice(0, 7)).map(c => <th key={c} className="px-2 py-2 whitespace-nowrap">{c}</th>)}</tr>
              </thead>
              <tbody>
                {rows.slice(0, 5).map((r, i) => (
                  <tr key={i} className="border-t border-gray-800">
                    {(czbooks && table === 'books' ? ['sku', 'title', 'author', 'price', 'format', 'genre', 'description'] : columns.slice(0, 7)).map(c => <td key={c} className="px-2 py-1 text-gray-300 max-w-[10rem] truncate">{r[c]}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-gray-600 text-xs uppercase tracking-wide">Preview: first 5 rows, first 7 columns</p>

          <button onClick={run} disabled={busy || missingCols.length > 0} className={btn}>
            {busy ? 'Importing...' : `Import ${rows.length} ${czbooks && table === 'books' ? 'books' : 'rows'}`}
          </button>
        </>
      )}

      {progress && <p className="text-gray-200 text-sm uppercase tracking-wide">{progress}</p>}
      {errors.length > 0 && (
        <div className="border border-red-900 p-3 max-h-48 overflow-y-auto">
          <p className="text-red-500 text-xs uppercase tracking-wide mb-2">Skipped rows</p>
          {errors.map((e, i) => <p key={i} className="text-gray-400 text-xs">Row {e.row} ({String(e.sku || 'no sku')}): {e.error}</p>)}
        </div>
      )}
    </div>
  )
}

const Tools = ({ session }: { session: Session }) => {
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  // Finds covers on Open Library for books that have none or a placeholder
  const fixCovers = async () => {
    setBusy(true)
    setMsg('Finding books without covers...')
    const { data: books, error } = await supabase
      .from('books')
      .select('id, title, author, isbn, cover_url')
      .or('cover_url.is.null,cover_url.ilike.%placehold.co%')
      .limit(1000)
    if (error || !books) { setMsg('Failed to load books.'); setBusy(false); return }

    const updates: { id: string; cover_url: string }[] = []
    for (const [i, b] of books.entries()) {
      setMsg(`Checking ${i + 1} of ${books.length}: ${b.title}`)
      try {
        const q = b.isbn
          ? `isbn=${encodeURIComponent(b.isbn)}`
          : `title=${encodeURIComponent(b.title)}&author=${encodeURIComponent(b.author)}`
        const res = await fetch(`https://openlibrary.org/search.json?${q}&limit=1&fields=cover_i`)
        const coverId = (await res.json()).docs?.[0]?.cover_i
        if (coverId) updates.push({ id: b.id, cover_url: `https://covers.openlibrary.org/b/id/${coverId}-L.jpg` })
      } catch { /* skip */ }
    }
    try {
      const r = updates.length ? await adminApi(session, { action: 'setCovers', updates }) : { saved: 0 }
      setMsg(`Done. ${r.saved} covers found out of ${books.length} books checked.`)
    } catch (e: any) { setMsg(e.message) }
    setBusy(false)
  }

  return (
    <div className="space-y-4">
      <p className="text-gray-400 text-sm">
        Looks up covers on Open Library for books with no cover or a placeholder. Made-up demo titles will not match anything.
      </p>
      <button onClick={fixCovers} disabled={busy} className={btnAlt}>Fix Missing Covers</button>
      {msg && <p className="text-gray-200 text-sm uppercase tracking-wide">{msg}</p>}
    </div>
  )
}

interface Order {
  id: string
  square_order_id: string
  total: number
  buyer_email: string | null
  shipping_address: any
  items: { name: string; quantity: number; price: number }[]
  environment: string
  fulfilled: boolean
  created_at: string
}

const Orders = ({ session }: { session: Session }) => {
  const [orders, setOrders] = useState<Order[] | null>(null)
  const [err, setErr] = useState('')

  const load = () => adminApi(session, { action: 'listOrders' })
    .then(r => setOrders(r.orders))
    .catch(e => setErr(e.message))

  useEffect(() => { load() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = async (o: Order) => {
    await adminApi(session, { action: 'setFulfilled', id: o.id, fulfilled: !o.fulfilled }).catch(e => setErr(e.message))
    load()
  }

  const addr = (a: any) => a ? [a.first_name && `${a.first_name} ${a.last_name || ''}`.trim(), a.address_line_1, a.address_line_2,
    [a.locality, a.administrative_district_level_1, a.postal_code].filter(Boolean).join(' ')].filter(Boolean).join(', ') : ''

  if (err) return <p className="text-red-500 text-sm uppercase tracking-wide">{err}</p>
  if (!orders) return <p className="text-gray-500 text-sm uppercase tracking-widest">Loading...</p>
  if (!orders.length) return <p className="text-gray-500 text-sm uppercase tracking-widest">No orders yet.</p>

  return (
    <div className="space-y-4">
      {orders.map(o => (
        <div key={o.id} className={`border p-4 ${o.fulfilled ? 'border-gray-800 opacity-60' : 'border-red-900'}`}>
          <div className="flex justify-between items-start gap-4 mb-2">
            <div>
              <p className="text-white font-bold">${Number(o.total).toFixed(2)}
                {o.environment !== 'production' && <span className="ml-2 text-xs text-yellow-500 uppercase tracking-wider">test</span>}
              </p>
              <p className="text-gray-500 text-xs">{new Date(o.created_at).toLocaleString()} · {o.buyer_email || 'no email'}</p>
            </div>
            <button onClick={() => toggle(o)}
              className={`px-3 py-1 text-xs uppercase tracking-widest border ${o.fulfilled ? 'border-gray-600 text-gray-400' : 'border-red-500 bg-red-700 text-white'}`}>
              {o.fulfilled ? 'Shipped' : 'Mark shipped'}
            </button>
          </div>
          <ul className="text-gray-300 text-sm mb-2">
            {o.items.map((i, n) => <li key={n}>{i.quantity} x {i.name} <span className="text-gray-500">${Number(i.price).toFixed(2)}</span></li>)}
          </ul>
          {o.shipping_address && <p className="text-gray-500 text-xs">Ship to: {addr(o.shipping_address)}</p>}
        </div>
      ))}
    </div>
  )
}

export const AdminPage = () => {
  const [session, setSession] = useState<Session | null>(null)
  const [ready, setReady] = useState(false)
  const [tab, setTab] = useState<'add' | 'import' | 'tools' | 'orders'>('import')

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true) })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])

  return (
    <div className="bg-black text-gray-200 min-h-screen w-full">
      <NavBar />
      {!ready ? null : !session ? <Login /> : (
        <main className="max-w-3xl mx-auto px-4 py-12">
          <div className="flex justify-between items-start mb-8">
            <h1 className="text-3xl font-bold text-white uppercase tracking-widest" style={{ textShadow: '0 0 8px #ff0000' }}>
              Back Room
            </h1>
            <button onClick={() => supabase.auth.signOut()} className="text-gray-500 hover:text-red-400 text-xs uppercase tracking-widest">
              Sign out
            </button>
          </div>
          <div className="flex gap-2 mb-10 border-b border-red-900 pb-4">
            {([['import', 'Import CSV'], ['add', 'Add Book'], ['orders', 'Orders'], ['tools', 'Tools']] as const).map(([k, l]) => (
              <button key={k} onClick={() => setTab(k)}
                className={`px-4 py-2 text-xs uppercase tracking-widest font-bold border ${tab === k ? 'bg-red-700 border-red-500 text-white' : 'border-red-900 text-gray-400 hover:text-white'}`}>
                {l}
              </button>
            ))}
          </div>
          {tab === 'import' && <ImportCsv session={session} />}
          {tab === 'add' && <AddBook session={session} />}
          {tab === 'tools' && <Tools session={session} />}
          {tab === 'orders' && <Orders session={session} />}
        </main>
      )}
    </div>
  )
}
