import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { BookCard } from './BookCard'
import { Book } from '../lib/catalog'

const FIELDS = 'id, sku, title, author, price, cover_url, condition, format, genre, staff_note, quantity, date_added'

interface Props {
  mode: 'staff-picks' | 'new-arrivals'
}

const COPY = {
  'staff-picks': { a: 'STAFF', b: 'PICKS', empty: 'No staff picks yet.', link: '/books', id: 'staff-picks' },
  'new-arrivals': { a: 'FRESH', b: 'ARRIVALS', empty: 'Nothing new this week.', link: '/books?sort=newest', id: 'new-arrivals' },
}

// Homepage book rows. Staff Picks = featured books with a staff note. New Arrivals = most recently added.
export const FeaturedBooks = ({ mode }: Props) => {
  const [books, setBooks] = useState<Book[]>([])
  const [loading, setLoading] = useState(true)
  const copy = COPY[mode]

  useEffect(() => {
    const fetchBooks = async () => {
      let query = supabase.from('books').select(FIELDS).eq('available', true)
      query = mode === 'staff-picks'
        ? query.eq('featured', true).order('date_added', { ascending: false }).limit(4)
        : query.order('date_added', { ascending: false }).order('title').limit(8)
      const { data, error } = await query
      if (!error && data) setBooks(data as Book[])
      setLoading(false)
    }
    fetchBooks()
  }, [mode])

  return (
    <section id={copy.id} className={`py-16 px-4 relative ${mode === 'new-arrivals' ? 'bg-gray-950' : 'bg-black'}`}>
      <div className="absolute inset-0 opacity-5 bg-[url('https://www.transparenttextures.com/patterns/noise-pattern-with-subtle-cross-lines.png')] bg-repeat"></div>
      <div className="max-w-7xl mx-auto relative">
        <div className="flex justify-between items-center mb-8">
          <h2 className="text-3xl font-bold text-white uppercase tracking-wide">
            <span className="border-b-2 border-red-500 pb-1">{copy.a}</span>{' '}
            <span className="inline-block transform -rotate-2">{copy.b}</span>
          </h2>
          <a href={copy.link} className="text-red-400 hover:text-red-300 uppercase text-sm tracking-wider font-bold border-b border-dashed border-red-800">
            SEE ALL
          </a>
        </div>
        {loading ? (
          <div className="text-gray-500 uppercase tracking-widest text-sm text-center py-12">Loading...</div>
        ) : books.length === 0 ? (
          <div className="text-gray-600 uppercase tracking-widest text-sm text-center py-12">{copy.empty}</div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {books.map(book => <BookCard key={book.id} book={book} showNote={mode === 'staff-picks'} />)}
          </div>
        )}
      </div>
    </section>
  )
}
