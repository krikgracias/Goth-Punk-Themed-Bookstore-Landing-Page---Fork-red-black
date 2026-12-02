import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { NavBar } from '../components/NavBar'
import { Footer } from '../components/Footer'
import { ArrowLeftIcon } from 'lucide-react'
import { useCart } from '../context/CartContext'
import { Book, BOOK_PLACEHOLDER, money } from '../lib/catalog'

export const BookDetailPage = () => {
  const { id } = useParams()
  const [book, setBook] = useState<Book | null>(null)
  const [loading, setLoading] = useState(true)
  const { addItem, has } = useCart()

  const inCart = book ? has('book', book.id) : false
  const stock = book?.quantity ?? 1

  const handleAddToCart = () => {
    if (!book) return
    addItem({
      kind: 'book',
      id: book.id,
      title: book.title,
      subtitle: book.author,
      price: book.price,
      image: book.cover_url || BOOK_PLACEHOLDER,
      max: stock,
    })
  }

  useEffect(() => {
    const fetchBook = async () => {
      const { data, error } = await supabase
        .from('books')
        .select('*')
        .eq('id', id)
        .maybeSingle()
      if (!error && data) setBook(data as Book)
      setLoading(false)
    }
    fetchBook()
  }, [id])

  if (loading) {
    return (
      <div className="bg-black min-h-screen w-full">
        <NavBar />
        <div className="text-gray-600 uppercase tracking-widest text-sm text-center py-24">
          Loading...
        </div>
      </div>
    )
  }

  if (!book) {
    return (
      <div className="bg-black min-h-screen w-full">
        <NavBar />
        <div className="text-gray-600 uppercase tracking-widest text-sm text-center py-24">
          Book not found.
        </div>
      </div>
    )
  }

  return (
    <div className="bg-black text-gray-200 min-h-screen w-full">
      <NavBar />
      <main className="max-w-5xl mx-auto px-4 py-12">
        <a
          href="/books"
          className="inline-flex items-center gap-2 text-red-500 hover:text-red-400 uppercase tracking-wider text-sm mb-10 border-b border-dashed border-red-800 pb-1"
        >
          <ArrowLeftIcon className="h-4 w-4" />
          Back to catalog
        </a>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-12 items-start">
          <div className="relative">
            <div className="absolute -top-4 -left-4 w-full h-full border-2 border-dashed border-red-700 z-0"></div>
            <img
              src={book.cover_url || BOOK_PLACEHOLDER} onError={e => { const img = e.currentTarget; if (!img.src.includes('placehold.co')) img.src = BOOK_PLACEHOLDER }}
              alt={book.title}
              className="w-full h-auto relative z-10 transform rotate-1"
            />
          </div>
          <div>
            <div className="flex flex-wrap gap-2 mb-4">
              {book.genre && (
                <span className="text-xs uppercase tracking-wider text-red-400 border border-red-800 px-2 py-1">
                  {book.genre}
                </span>
              )}
              <span className="text-xs uppercase tracking-wider text-gray-500 border border-gray-700 px-2 py-1">
                {book.format}
              </span>
              <span className="text-xs uppercase tracking-wider text-gray-500 border border-gray-700 px-2 py-1">
                {book.condition}
              </span>
            </div>
            <h1
              className="text-3xl font-bold text-white uppercase tracking-wide mb-2"
              style={{ textShadow: '0 0 6px #ff000044' }}
            >
              {book.title}
            </h1>
            <p className="text-gray-400 text-lg mb-6">{book.author}</p>
            {book.staff_note && (
              <p className="text-gray-200 italic border-l-2 border-red-600 pl-4 mb-6">
                {book.staff_note}
              </p>
            )}
            {book.description && (
              <p className="text-gray-300 leading-relaxed mb-8">
                {book.description}
              </p>
            )}
            <div className="border-t border-red-900 pt-6 mb-8">
              <div className="flex items-center justify-between">
                <span className="text-3xl font-bold text-red-400">
                  {money(book.price)}
                </span>
                <span className="text-gray-500 text-sm uppercase tracking-wide">
                  {stock} {stock === 1 ? 'copy' : 'copies'} available
                </span>
              </div>
            </div>
            {book.isbn && (
              <p className="text-gray-600 text-xs uppercase tracking-wider mb-6">
                ISBN: {book.isbn}
              </p>
            )}
            <button
              onClick={handleAddToCart}
              disabled={inCart}
              className="block w-full bg-red-700 hover:bg-red-600 text-white py-4 uppercase tracking-widest font-bold text-sm transition-colors border border-red-500 text-center disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {inCart ? 'Added to Cart' : 'Add to Cart'}
            </button>
            <p className="text-gray-600 text-xs text-center mt-3 uppercase tracking-wide">
              Secure checkout by Square
            </p>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  )
}