import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { GENRES } from '../lib/catalog'

// "Browse the Chaos": one tile per genre that actually has books, with live counts.
export const Categories = () => {
  const [counts, setCounts] = useState<{ genre: string; count: number }[] | null>(null)

  useEffect(() => {
    const load = async () => {
      const results = await Promise.all(
        GENRES.map(async genre => {
          const { count } = await supabase
            .from('books')
            .select('id', { count: 'exact', head: true })
            .eq('available', true)
            .eq('genre', genre)
          return { genre, count: count ?? 0 }
        })
      )
      setCounts(results.filter(r => r.count > 0).sort((a, b) => b.count - a.count))
    }
    load()
  }, [])

  return (
    <section id="browse" className="py-16 px-4 bg-black relative">
      <div className="absolute inset-0 opacity-10 bg-[url('https://www.transparenttextures.com/patterns/scratches.png')] bg-repeat"></div>
      <div className="absolute inset-0 opacity-5 bg-[url('https://www.transparenttextures.com/patterns/plaid.png')] bg-repeat"></div>
      <div className="max-w-7xl mx-auto relative">
        <h2 className="text-3xl font-bold text-white text-center mb-12 uppercase tracking-widest">
          <span className="border-b-2 border-red-500 pb-1 inline-block transform -rotate-1">BROWSE</span>{' '}
          <span className="inline-block transform rotate-1">THE CHAOS</span>
        </h2>
        {counts === null ? (
          <div className="text-gray-500 uppercase tracking-widest text-sm text-center py-12">Loading...</div>
        ) : counts.length === 0 ? (
          <div className="text-gray-600 uppercase tracking-widest text-sm text-center py-12">Shelves are empty. For now.</div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {counts.map(({ genre, count }, i) => (
              <a
                key={genre}
                href={`/books?genre=${encodeURIComponent(genre)}`}
                className={`group relative block bg-gray-900 border-2 border-dashed border-red-800 hover:border-red-500 hover:bg-red-950 p-6 transition-all duration-300 ${i % 2 ? 'rotate-1' : '-rotate-1'} hover:rotate-0`}
              >
                <h3 className="text-xl md:text-2xl font-bold text-white uppercase tracking-wide mb-2 group-hover:text-red-300">
                  {genre}
                </h3>
                <p className="text-red-400 text-sm uppercase tracking-wider">
                  {count} {count === 1 ? 'title' : 'titles'}
                </p>
                <span className="absolute bottom-3 right-4 text-red-600 text-xs uppercase tracking-widest opacity-0 group-hover:opacity-100 transition-opacity">
                  Dive in
                </span>
              </a>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
