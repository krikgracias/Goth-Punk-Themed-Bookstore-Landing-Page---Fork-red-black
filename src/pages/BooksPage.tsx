import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { NavBar } from '../components/NavBar'
import { Footer } from '../components/Footer'
import { BookCard } from '../components/BookCard'
import { SearchIcon } from 'lucide-react'
import { Book, GENRES, CONDITIONS, FORMATS } from '../lib/catalog'

const PAGE_SIZE = 24
const FIELDS = 'id, sku, title, author, price, cover_url, condition, format, genre, quantity, date_added'
const SORTS: Record<string, { label: string; col: string; asc: boolean }> = {
  title: { label: 'Title A-Z', col: 'title', asc: true },
  newest: { label: 'Newest', col: 'date_added', asc: false },
  price_low: { label: 'Price: Low', col: 'price', asc: true },
  price_high: { label: 'Price: High', col: 'price', asc: false },
}

const selectCls = 'bg-gray-900 border border-red-900 text-white py-2 px-3 text-sm uppercase tracking-wide focus:outline-none focus:border-red-500 rounded-none'

export const BooksPage = () => {
  const [params, setParams] = useSearchParams()
  const genre = params.get('genre') || 'All'
  const condition = params.get('condition') || 'All'
  const format = params.get('format') || 'All'
  const sort = SORTS[params.get('sort') || ''] ? params.get('sort')! : 'title'
  const search = params.get('search') || ''
  const page = Math.max(1, parseInt(params.get('page') || '1', 10) || 1)

  const [books, setBooks] = useState<Book[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [searchInput, setSearchInput] = useState(search)

  // Update one or more URL params; any filter change resets to page 1
  const setParam = (changes: Record<string, string>) => {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(changes)) {
      if (!v || v === 'All' || (k === 'sort' && v === 'title') || (k === 'page' && v === '1')) next.delete(k)
      else next.set(k, v)
    }
    if (!('page' in changes)) next.delete('page')
    setParams(next)
  }

  useEffect(() => setSearchInput(search), [search])

  // Debounce typing into the search box
  useEffect(() => {
    if (searchInput === search) return
    const t = setTimeout(() => setParam({ search: searchInput.trim() }), 350)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput])

  useEffect(() => {
    const fetchBooks = async () => {
      setLoading(true)
      const s = SORTS[sort]
      let query = supabase
        .from('books')
        .select(FIELDS, { count: 'exact' })
        .eq('available', true)
        .order(s.col, { ascending: s.asc })
        .order('title')
        .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1)

      if (genre !== 'All') query = query.eq('genre', genre)
      if (condition !== 'All') query = query.eq('condition', condition)
      if (format !== 'All') query = query.eq('format', format)
      const safe = search.replace(/[,()%*\\]/g, ' ').trim()
      if (safe) query = query.or(`title.ilike.%${safe}%,author.ilike.%${safe}%`)

      const { data, count, error } = await query
      if (!error && data) {
        setBooks(data as Book[])
        setTotal(count ?? 0)
      }
      setLoading(false)
    }
    fetchBooks()
  }, [genre, condition, format, sort, search, page])

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const filtered = genre !== 'All' || condition !== 'All' || format !== 'All' || !!search

  const goPage = (p: number) => {
    setParam({ page: String(p) })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="bg-black text-gray-200 min-h-screen w-full">
      <NavBar />
      <main className="max-w-7xl mx-auto px-4 py-12">
        <div className="mb-10">
          <h1 className="text-4xl font-bold text-white uppercase tracking-widest mb-2" style={{ textShadow: '0 0 8px #ff0000' }}>
            {genre !== 'All' ? genre : 'The Stacks'}
          </h1>
          <p className="text-gray-500 uppercase tracking-wide text-sm">
            {total} {total === 1 ? 'title' : 'titles'} {filtered ? 'found' : 'available'}
          </p>
        </div>

        <div className="relative mb-6">
          <SearchIcon className="absolute left-4 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-500" />
          <input
            type="text"
            placeholder="SEARCH BY TITLE OR AUTHOR..."
            value={searchInput}
            onChange={e => setSearchInput(e.target.value)}
            className="w-full py-3 pl-12 pr-4 bg-gray-900 border border-red-900 text-white focus:outline-none focus:border-red-500 rounded-none uppercase tracking-wide text-sm"
          />
        </div>

        <div className="flex flex-wrap gap-4 mb-10">
          {[
            { label: 'Genre', key: 'genre', value: genre, options: ['All', ...GENRES] },
            { label: 'Condition', key: 'condition', value: condition, options: ['All', ...CONDITIONS] },
            { label: 'Format', key: 'format', value: format, options: ['All', ...FORMATS] },
          ].map(f => (
            <div key={f.key} className="flex flex-col gap-1">
              <label className="text-gray-600 text-xs uppercase tracking-wider">{f.label}</label>
              <select value={f.value} onChange={e => setParam({ [f.key]: e.target.value })} className={selectCls}>
                {f.options.map(o => <option key={o} value={o}>{o}</option>)}
              </select>
            </div>
          ))}
          <div className="flex flex-col gap-1">
            <label className="text-gray-600 text-xs uppercase tracking-wider">Sort</label>
            <select value={sort} onChange={e => setParam({ sort: e.target.value })} className={selectCls}>
              {Object.entries(SORTS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
            </select>
          </div>
          {filtered && (
            <div className="flex flex-col justify-end">
              <button
                onClick={() => { setSearchInput(''); setParams(sort !== 'title' ? { sort } : {}) }}
                className="text-red-500 hover:text-red-400 text-xs uppercase tracking-wider border-b border-dashed border-red-800 pb-1"
              >
                Clear Filters
              </button>
            </div>
          )}
        </div>

        {loading ? (
          <div className="text-gray-600 uppercase tracking-widest text-sm text-center py-24">Loading...</div>
        ) : books.length === 0 ? (
          <div className="text-gray-600 uppercase tracking-widest text-sm text-center py-24">No books found.</div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {books.map(book => <BookCard key={book.id} book={book} />)}
          </div>
        )}

        {pages > 1 && (
          <div className="flex items-center justify-center gap-4 mt-12">
            <button
              disabled={page <= 1}
              onClick={() => goPage(page - 1)}
              className="px-4 py-2 border border-red-900 text-xs uppercase tracking-widest hover:border-red-500 disabled:opacity-30"
            >
              Prev
            </button>
            <span className="text-gray-500 text-xs uppercase tracking-widest">
              Page {page} of {pages}
            </span>
            <button
              disabled={page >= pages}
              onClick={() => goPage(page + 1)}
              className="px-4 py-2 border border-red-900 text-xs uppercase tracking-widest hover:border-red-500 disabled:opacity-30"
            >
              Next
            </button>
          </div>
        )}
      </main>
      <Footer />
    </div>
  )
}
