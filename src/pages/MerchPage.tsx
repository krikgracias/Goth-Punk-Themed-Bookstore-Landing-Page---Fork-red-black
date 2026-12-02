import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { NavBar } from '../components/NavBar'
import { Footer } from '../components/Footer'
import { MerchCard } from '../components/MerchCard'
import { groupProducts, MERCH_TYPES, Product, ProductGroup } from '../lib/catalog'

const PLURAL: Record<string, string> = { All: 'All', Patch: 'Patches' }
const tabLabel = (t: string) => PLURAL[t] || `${t}s`

export const MerchPage = () => {
  const [groups, setGroups] = useState<ProductGroup[]>([])
  const [loading, setLoading] = useState(true)
  const [params, setParams] = useSearchParams()
  const type = params.get('type') || 'All'

  useEffect(() => {
    const load = async () => {
      const { data } = await supabase
        .from('products')
        .select('*')
        .eq('available', true)
        .order('item_id')
        .order('sku')
      setGroups(groupProducts((data as Product[]) || []))
      setLoading(false)
    }
    load()
  }, [])

  // Only show tabs for types that have products, in a fixed order
  const tabs = useMemo(() => {
    const present = new Set(groups.map(g => g.type))
    const known = MERCH_TYPES.filter(t => present.has(t))
    const extra = [...present].filter(t => !MERCH_TYPES.includes(t)).sort()
    return ['All', ...known, ...extra]
  }, [groups])

  const rank = (t: string) => { const i = MERCH_TYPES.indexOf(t); return i < 0 ? 99 : i }
  const shown = (type === 'All' ? groups : groups.filter(g => g.type === type))
    .slice()
    .sort((a, b) => rank(a.type) - rank(b.type))

  return (
    <div className="bg-black text-gray-200 min-h-screen w-full">
      <NavBar />
      <main className="max-w-7xl mx-auto px-4 py-12">
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-white uppercase tracking-widest mb-2" style={{ textShadow: '0 0 8px #ff0000' }}>
            The Merch Table
          </h1>
          <p className="text-gray-500 uppercase tracking-wide text-sm">
            Shirts, stickers, bags, records and more. Every sale keeps the lights on.
          </p>
        </div>

        <div className="flex flex-wrap gap-2 mb-10 border-b border-red-900 pb-4">
          {tabs.map(t => (
            <button
              key={t}
              onClick={() => setParams(t === 'All' ? {} : { type: t })}
              className={`px-4 py-2 text-xs uppercase tracking-widest font-bold border transition-colors
                ${t === type ? 'bg-red-700 border-red-500 text-white' : 'border-red-900 text-gray-400 hover:text-white hover:border-red-500'}`}
            >
              {tabLabel(t)}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="text-gray-600 uppercase tracking-widest text-sm text-center py-24">Loading...</div>
        ) : shown.length === 0 ? (
          <div className="text-gray-600 uppercase tracking-widest text-sm text-center py-24">Nothing here yet.</div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {shown.map(g => <MerchCard key={g.item_id} group={g} />)}
          </div>
        )}
      </main>
      <Footer />
    </div>
  )
}
