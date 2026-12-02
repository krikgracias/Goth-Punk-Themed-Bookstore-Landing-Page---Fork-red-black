import React, { createContext, useContext, useState, useEffect } from 'react'

export type CartKind = 'book' | 'product'

export interface CartItem {
  key: string          // `${kind}:${id}`
  kind: CartKind
  id: string           // books.id or products.id
  title: string
  subtitle: string     // author, or variant / type for merch
  price: number
  image: string
  quantity: number
  max: number          // stock on hand when added
}

type NewItem = Omit<CartItem, 'key' | 'quantity'>

interface CartContextType {
  items: CartItem[]
  addItem: (item: NewItem) => void
  removeItem: (key: string) => void
  updateQuantity: (key: string, quantity: number) => void
  clearCart: () => void
  has: (kind: CartKind, id: string) => boolean
  total: number
  count: number
}

const CartContext = createContext<CartContextType | null>(null)
const STORAGE_KEY = 'cart.v2'

function load(): CartItem[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    return stored ? JSON.parse(stored) : []
  } catch { return [] }
}

export const CartProvider = ({ children }: { children: React.ReactNode }) => {
  const [items, setItems] = useState<CartItem[]>(load)

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(items)) } catch { /* storage unavailable */ }
  }, [items])

  const addItem = (item: NewItem) => {
    const key = `${item.kind}:${item.id}`
    const max = Math.max(1, item.max || 1)
    setItems(prev => {
      const existing = prev.find(i => i.key === key)
      if (existing) {
        return prev.map(i => i.key === key ? { ...i, quantity: Math.min(i.quantity + 1, max) } : i)
      }
      return [...prev, { ...item, key, max, quantity: 1 }]
    })
  }

  const removeItem = (key: string) => setItems(prev => prev.filter(i => i.key !== key))

  const updateQuantity = (key: string, quantity: number) => {
    if (quantity < 1) return
    setItems(prev => prev.map(i => i.key === key ? { ...i, quantity: Math.min(quantity, i.max) } : i))
  }

  const clearCart = () => setItems([])
  const has = (kind: CartKind, id: string) => items.some(i => i.key === `${kind}:${id}`)
  const total = items.reduce((sum, i) => sum + i.price * i.quantity, 0)
  const count = items.reduce((sum, i) => sum + i.quantity, 0)

  return (
    <CartContext.Provider value={{ items, addItem, removeItem, updateQuantity, clearCart, has, total, count }}>
      {children}
    </CartContext.Provider>
  )
}

export const useCart = () => {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used inside CartProvider')
  return ctx
}
