import { useNavigate } from 'react-router-dom'
import { ShoppingCartIcon, CheckIcon } from 'lucide-react'
import { useCart } from '../context/CartContext'
import { Book, BOOK_PLACEHOLDER, isNewArrival, money } from '../lib/catalog'

interface BookCardProps {
  book: Book
  showNote?: boolean
}

export const BookCard = ({ book, showNote }: BookCardProps) => {
  const navigate = useNavigate()
  const { addItem, has } = useCart()
  const inCart = has('book', book.id)
  const cover = book.cover_url || BOOK_PLACEHOLDER

  return (
    <div
      onClick={() => navigate(`/books/${book.id}`)}
      className="group relative bg-gray-900 border border-red-900 hover:border-red-500 transition-all duration-300 p-4 flex flex-col transform hover:-rotate-1 cursor-pointer"
    >
      {isNewArrival(book.date_added) && (
        <div className="absolute -top-3 -right-3 bg-red-600 text-white text-xs font-bold px-3 py-1 uppercase tracking-wider z-10 transform rotate-12 shadow-md">
          Fresh Cut
        </div>
      )}
      <div className="relative mb-4 overflow-hidden">
        <img
          src={cover}
          alt={`Cover of ${book.title} by ${book.author}`}
          loading="lazy"
          onError={e => { const img = e.currentTarget; if (!img.src.includes('placehold.co')) img.src = BOOK_PLACEHOLDER }}
          className="w-full h-64 object-contain transition-transform duration-500 group-hover:scale-105"
        />
        <div className="absolute top-0 left-0 w-8 h-8 bg-gray-300 opacity-30 transform rotate-45 translate-x-[-50%] translate-y-[-50%]"></div>
        <div className="absolute top-0 right-0 w-8 h-8 bg-gray-300 opacity-30 transform rotate-45 translate-x-[50%] translate-y-[-50%]"></div>
      </div>
      <h3 className="text-white font-bold text-lg mb-1 line-clamp-1 uppercase tracking-wide">
        {book.title}
      </h3>
      <p className="text-gray-400 text-sm mb-2">{book.author}</p>
      {showNote && book.staff_note && (
        <p className="text-gray-300 text-sm italic border-l-2 border-red-700 pl-3 mb-3 line-clamp-3">
          {book.staff_note}
        </p>
      )}
      <div className="mt-auto flex justify-between items-center">
        <span className="text-red-400 font-bold">{money(book.price)}</span>
        <button
          aria-label={inCart ? 'In cart' : 'Add to cart'}
          disabled={inCart}
          onClick={e => {
            e.stopPropagation()
            addItem({
              kind: 'book',
              id: book.id,
              title: book.title,
              subtitle: book.author,
              price: book.price,
              image: cover,
              max: book.quantity ?? 1,
            })
          }}
          className="bg-red-700 hover:bg-red-600 disabled:bg-gray-800 p-2 rounded-sm transition-colors"
        >
          {inCart ? <CheckIcon className="h-4 w-4" /> : <ShoppingCartIcon className="h-4 w-4" />}
        </button>
      </div>
    </div>
  )
}
