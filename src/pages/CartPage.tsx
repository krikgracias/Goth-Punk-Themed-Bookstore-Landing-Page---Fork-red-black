import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useCart } from '../context/CartContext'
import { NavBar } from '../components/NavBar'
import { Footer } from '../components/Footer'
import { TrashIcon } from 'lucide-react'
import { money, BOOK_PLACEHOLDER } from '../lib/catalog'

export const CartPage = () => {
  const [params] = useSearchParams()
  const paid = params.get('paid') === '1'
  const { items, removeItem, clearCart, updateQuantity, total } = useCart()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  // Square sends the buyer back to /cart?paid=1 after a successful payment
  useEffect(() => {
    if (paid) clearCart()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paid])

  const handleCheckout = async () => {
    setBusy(true)
    setError('')
    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: items.map(i => ({ kind: i.kind, id: i.id, quantity: i.quantity })) }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.url) throw new Error(data.error || 'Checkout failed. Try again.')
      window.location.href = data.url
    } catch (e: any) {
      setError(e.message)
      setBusy(false)
    }
  }

  if (paid) {
    return (
      <div className="bg-black text-gray-200 min-h-screen w-full">
        <NavBar />
        <main className="max-w-2xl mx-auto px-4 py-24 text-center">
          <div className="text-6xl mb-6">✓</div>
          <h1 className="text-3xl font-bold text-white uppercase tracking-widest mb-4" style={{ textShadow: '0 0 8px #ff0000' }}>
            Order Received
          </h1>
          <p className="text-gray-400 mb-10">Thanks for keeping the scene alive. Square will email your receipt.</p>
          <a href="/books" className="inline-block bg-red-700 hover:bg-red-600 text-white px-8 py-3 uppercase tracking-widest font-bold text-sm border border-red-500">
            Keep Browsing
          </a>
        </main>
        <Footer />
      </div>
    )
  }

  return (
    <div className="bg-black text-gray-200 min-h-screen w-full">
      <NavBar />
      <main className="max-w-2xl mx-auto px-4 py-12">
        <h1 className="text-3xl font-bold text-white uppercase tracking-widest mb-2" style={{ textShadow: '0 0 8px #ff0000' }}>
          Your Cart
        </h1>
        <p className="text-gray-600 text-xs uppercase tracking-wide mb-10">
          {items.length === 0 ? 'Nothing here yet.' : `${items.length} item${items.length > 1 ? 's' : ''}`}
        </p>

        {items.length === 0 ? (
          <div className="text-center py-24">
            <p className="text-gray-600 uppercase tracking-widest text-sm mb-8">Your cart is empty.</p>
            <div className="flex gap-4 justify-center">
              <a href="/books" className="inline-block bg-red-700 hover:bg-red-600 text-white px-8 py-3 uppercase tracking-widest font-bold text-sm border border-red-500">
                Browse Books
              </a>
              <a href="/merch" className="inline-block border border-dashed border-red-600 hover:bg-gray-900 text-white px-8 py-3 uppercase tracking-widest font-bold text-sm">
                Merch
              </a>
            </div>
          </div>
        ) : (
          <>
            <div className="space-y-4 mb-8">
              {items.map(item => (
                <div key={item.key} className="flex gap-4 bg-gray-900 border border-red-900 p-4 items-center">
                  <img src={item.image} onError={e => { const img = e.currentTarget; if (!img.src.includes('placehold.co')) img.src = BOOK_PLACEHOLDER }} alt={item.title} className="w-16 h-20 object-cover flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <h3 className="text-white font-bold uppercase tracking-wide text-sm line-clamp-1">{item.title}</h3>
                    <p className="text-gray-400 text-xs mb-2">{item.subtitle}</p>
                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => updateQuantity(item.key, item.quantity - 1)}
                        aria-label="Decrease"
                        className="w-6 h-6 bg-gray-800 border border-red-900 text-white text-sm flex items-center justify-center hover:bg-red-900"
                      >-</button>
                      <span className="text-white text-sm w-4 text-center">{item.quantity}</span>
                      <button
                        onClick={() => updateQuantity(item.key, item.quantity + 1)}
                        disabled={item.quantity >= item.max}
                        aria-label="Increase"
                        className="w-6 h-6 bg-gray-800 border border-red-900 text-white text-sm flex items-center justify-center hover:bg-red-900 disabled:opacity-30"
                      >+</button>
                      <span className="text-red-400 font-bold text-sm ml-2">{money(item.price * item.quantity)}</span>
                    </div>
                  </div>
                  <button onClick={() => removeItem(item.key)} aria-label="Remove" className="text-gray-600 hover:text-red-500 transition-colors flex-shrink-0">
                    <TrashIcon className="h-5 w-5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="border-t border-red-900 pt-6 mb-6">
              <div className="flex justify-between items-center mb-2">
                <span className="text-gray-400 uppercase tracking-wide text-sm">Subtotal</span>
                <span className="text-white font-bold text-xl">{money(total)}</span>
              </div>
              <p className="text-gray-600 text-xs uppercase tracking-wide">Shipping and tax calculated at checkout</p>
            </div>

            {error && <p className="text-red-500 text-sm uppercase tracking-wide mb-4">{error}</p>}

            <div className="space-y-3">
              <button
                onClick={handleCheckout}
                disabled={busy}
                className="w-full bg-red-700 hover:bg-red-600 text-white py-4 uppercase tracking-widest font-bold text-sm border border-red-500 transition-colors disabled:opacity-50"
              >
                {busy ? 'Opening checkout...' : 'Checkout with Square'}
              </button>
              <button
                onClick={clearCart}
                className="w-full bg-transparent hover:bg-gray-900 text-gray-500 hover:text-red-400 py-3 uppercase tracking-widest text-xs border border-gray-800 transition-colors"
              >
                Empty Cart
              </button>
            </div>
          </>
        )}
      </main>
      <Footer />
    </div>
  )
}
