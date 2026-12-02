import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { MerchCard } from './MerchCard'
import { groupProducts, Product, ProductGroup } from '../lib/catalog'

// Homepage row of featured merch
export const MerchStrip = () => {
  const [groups, setGroups] = useState<ProductGroup[] | null>(null)

  useEffect(() => {
    const load = async () => {
      const { data } = await supabase
        .from('products')
        .select('*')
        .eq('available', true)
        .order('item_id')
        .order('sku')
      const all = groupProducts((data as Product[]) || [])
      const featured = all.filter(g => g.featured)
      setGroups((featured.length ? featured : all).slice(0, 4))
    }
    load()
  }, [])

  if (groups && groups.length === 0) return null

  return (
    <section id="merch" className="py-16 px-4 bg-gray-950 relative">
      <div className="absolute inset-0 opacity-10 bg-[url('https://www.transparenttextures.com/patterns/black-thread-light.png')] bg-repeat"></div>
      <div className="max-w-7xl mx-auto relative">
        <div className="flex justify-between items-center mb-8">
          <h2 className="text-3xl font-bold text-white uppercase tracking-wide">
            <span className="border-b-2 border-red-500 pb-1">MERCH</span>{' '}
            <span className="inline-block transform rotate-2">TABLE</span>
          </h2>
          <a href="/merch" className="text-red-400 hover:text-red-300 uppercase text-sm tracking-wider font-bold border-b border-dashed border-red-800">
            SEE ALL
          </a>
        </div>
        {groups === null ? (
          <div className="text-gray-500 uppercase tracking-widest text-sm text-center py-12">Loading...</div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {groups.map(g => <MerchCard key={g.item_id} group={g} />)}
          </div>
        )}
      </div>
    </section>
  )
}
