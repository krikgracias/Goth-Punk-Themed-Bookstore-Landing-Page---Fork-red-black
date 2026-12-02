import { useState } from 'react'
import { ShoppingCartIcon } from 'lucide-react'
import { useCart } from '../context/CartContext'
import { ProductGroup, MERCH_PLACEHOLDER, money } from '../lib/catalog'

export const MerchCard = ({ group }: { group: ProductGroup }) => {
  const { addItem, items } = useCart()
  const inStock = group.variants.filter(v => v.quantity > 0)
  const [variantId, setVariantId] = useState(inStock[0]?.id ?? group.variants[0].id)
  const selected = group.variants.find(v => v.id === variantId) ?? group.variants[0]
  const hasVariants = group.variants.length > 1 || !!group.variants[0].variant
  const soldOut = inStock.length === 0
  const inCartQty = items.find(i => i.key === `product:${selected.id}`)?.quantity ?? 0
  const maxedOut = inCartQty >= selected.quantity
  const image = group.image_url || MERCH_PLACEHOLDER
  const subtitle = [group.artist, group.format].filter(Boolean).join(' / ') || group.type

  const add = () => {
    addItem({
      kind: 'product',
      id: selected.id,
      title: group.name,
      subtitle: selected.variant ? `${group.type} / ${selected.variant}` : subtitle,
      price: selected.price,
      image,
      max: selected.quantity,
    })
  }

  return (
    <div className="group relative bg-gray-900 border border-red-900 hover:border-red-500 transition-all duration-300 p-4 flex flex-col">
      {soldOut && (
        <div className="absolute -top-3 -right-3 bg-gray-700 text-white text-xs font-bold px-3 py-1 uppercase tracking-wider z-10 rotate-12">
          Sold Out
        </div>
      )}
      <div className="relative mb-4 overflow-hidden aspect-square bg-black">
        <img src={image} alt={group.name} loading="lazy"
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
      </div>
      <p className="text-red-500 text-xs uppercase tracking-widest mb-1">{group.type}</p>
      <h3 className="text-white font-bold text-lg mb-1 line-clamp-1 uppercase tracking-wide">{group.name}</h3>
      <p className="text-gray-400 text-sm mb-3 line-clamp-1">{group.type === 'Album' ? subtitle : group.description}</p>

      {hasVariants && (
        <div className="flex flex-wrap gap-2 mb-4">
          {group.variants.map(v => (
            <button
              key={v.id}
              disabled={v.quantity < 1}
              onClick={() => setVariantId(v.id)}
              className={`min-w-[2.5rem] px-2 py-1 text-xs uppercase tracking-wide border transition-colors
                ${v.id === selected.id ? 'bg-red-700 border-red-500 text-white' : 'border-red-900 text-gray-300 hover:border-red-500'}
                disabled:opacity-30 disabled:line-through disabled:cursor-not-allowed`}
            >
              {v.variant || 'One size'}
            </button>
          ))}
        </div>
      )}

      <div className="mt-auto flex justify-between items-center">
        <span className="text-red-400 font-bold">{money(selected.price)}</span>
        <button
          onClick={add}
          disabled={soldOut || selected.quantity < 1 || maxedOut}
          aria-label="Add to cart"
          className="flex items-center gap-2 bg-red-700 hover:bg-red-600 disabled:bg-gray-800 disabled:text-gray-500 px-3 py-2 text-xs uppercase tracking-wider font-bold transition-colors"
        >
          <ShoppingCartIcon className="h-4 w-4" />
          {maxedOut && !soldOut ? 'All in cart' : 'Add'}
        </button>
      </div>
    </div>
  )
}
