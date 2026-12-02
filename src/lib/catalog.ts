// Shared catalog types and option lists, used by the store pages and the admin page

export interface Book {
  id: string
  sku: string | null
  title: string
  author: string
  price: number
  cover_url: string | null
  condition: string
  format: string
  genre: string | null
  description?: string | null
  isbn?: string | null
  staff_note?: string | null
  quantity?: number
  date_added?: string
  featured?: boolean
}

export interface Product {
  id: string
  item_id: string
  sku: string
  name: string
  variant: string | null
  type: string
  artist: string | null
  format: string | null
  description: string | null
  price: number
  quantity: number
  image_url: string | null
  featured: boolean
  date_added: string
}

// One merch item with all of its variants (sizes, colors)
export interface ProductGroup {
  item_id: string
  name: string
  type: string
  artist: string | null
  format: string | null
  description: string | null
  image_url: string | null
  featured: boolean
  variants: Product[]
}

export const GENRES = ['Fiction', 'Classics', 'Literary Fiction', 'Horror', 'Thriller', 'Mystery',
  'Sci-Fi', 'Fantasy', 'Romance', 'Graphic Novels', 'Punk History', 'Music History', 'Poetry',
  'Biography', 'Memoir', 'History', 'Philosophy', 'Religion', 'Science', 'Nonfiction', 'Self Help',
  'Cooking', 'Gardening', 'Children', 'Young Adult', 'Other']
export const CONDITIONS = ['New', 'Like New', 'Very Good', 'Good', 'Acceptable']
export const FORMATS = ['Paperback', 'Hardcover', 'Ebook', 'Audiobook']
export const MERCH_TYPES = ['Shirt', 'Hoodie', 'Sticker', 'Bag', 'Album', 'Patch', 'Pin', 'Mug', 'Zine']

export const BOOK_PLACEHOLDER = 'https://placehold.co/600x800/0a0a0a/dc2626/png?font=oswald&text=No+Cover'
export const MERCH_PLACEHOLDER = 'https://placehold.co/800x800/0a0a0a/dc2626/png?font=oswald&text=Gutter+Punk'

// Books added within this many days get the "Fresh Cut" badge
export const NEW_ARRIVAL_DAYS = 30

export const isNewArrival = (date?: string) =>
  !!date && Date.now() - new Date(date).getTime() < NEW_ARRIVAL_DAYS * 86400000

export const money = (n: number) => `$${Number(n).toFixed(2)}`

export function groupProducts(rows: Product[]): ProductGroup[] {
  const map = new Map<string, ProductGroup>()
  for (const r of rows) {
    let g = map.get(r.item_id)
    if (!g) {
      g = { item_id: r.item_id, name: r.name, type: r.type, artist: r.artist, format: r.format,
        description: r.description, image_url: r.image_url, featured: false, variants: [] }
      map.set(r.item_id, g)
    }
    g.featured = g.featured || r.featured
    g.variants.push(r)
  }
  return [...map.values()]
}
