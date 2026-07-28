import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { SlidersHorizontal } from 'lucide-react'
import api from '../api/axios'
import ProductCard from '../components/ProductCard'
import Seo from '../components/Seo'
import buildTree from '../utils/buildTree'

function CategoryNode({ node, activeSlug, onSelect, depth = 0 }) {
  return (
    <div>
      <button
        onClick={() => onSelect(node.slug)}
        style={{
          display: 'block', width: '100%', textAlign: 'left', padding: '7px 10px', paddingLeft: 10 + depth * 14,
          borderRadius: 'var(--radius-sm)', background: activeSlug === node.slug ? 'var(--brand-50)' : 'transparent',
          color: activeSlug === node.slug ? 'var(--brand-700)' : 'var(--text)', fontWeight: activeSlug === node.slug ? 700 : 400,
          border: 'none', fontSize: 'var(--text-sm)',
        }}
      >
        {node.name}
      </button>
      {node.children?.map(child => (
        <CategoryNode key={child.id} node={child} activeSlug={activeSlug} onSelect={onSelect} depth={depth + 1} />
      ))}
    </div>
  )
}

export default function Catalog() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [categories, setCategories] = useState([])
  const [result, setResult] = useState({ products: [], total: 0, totalPages: 1 })
  const [loading, setLoading] = useState(true)
  const [minPrice, setMinPrice] = useState(searchParams.get('minPrice') || '')
  const [maxPrice, setMaxPrice] = useState(searchParams.get('maxPrice') || '')

  const category = searchParams.get('category') || ''
  const search = searchParams.get('search') || ''
  const sort = searchParams.get('sort') || ''
  const page = parseInt(searchParams.get('page') || '1', 10)
  const appliedMinPrice = searchParams.get('minPrice') || ''
  const appliedMaxPrice = searchParams.get('maxPrice') || ''

  useEffect(() => {
    api.get('/categories').then(r => setCategories(r.data)).catch(() => {})
  }, [])

  useEffect(() => {
    setLoading(true)
    api.get('/catalog/products', {
      params: {
        category: category || undefined, search: search || undefined, sort: sort || undefined,
        minPrice: appliedMinPrice || undefined, maxPrice: appliedMaxPrice || undefined,
        page, pageSize: 24,
      },
    })
      .then(r => setResult(r.data))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [category, search, sort, appliedMinPrice, appliedMaxPrice, page])

  const updateParam = (key, value) => {
    const next = new URLSearchParams(searchParams)
    if (value) next.set(key, value); else next.delete(key)
    if (key !== 'page') next.delete('page')
    setSearchParams(next)
  }

  const applyPriceRange = () => {
    const next = new URLSearchParams(searchParams)
    if (minPrice) next.set('minPrice', minPrice); else next.delete('minPrice')
    if (maxPrice) next.set('maxPrice', maxPrice); else next.delete('maxPrice')
    next.delete('page')
    setSearchParams(next)
  }

  const clearFilters = () => {
    setMinPrice(''); setMaxPrice('')
    setSearchParams({})
  }

  const hasActiveFilters = category || search || appliedMinPrice || appliedMaxPrice
  const tree = buildTree(categories)

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '240px 1fr', gap: 'var(--space-8)' }}>
      <Seo title="Tüm Ürünler" description="Kehribar, oltu taşı ve daha fazlası — kategoriye ve fiyata göre filtreleyerek tesbih koleksiyonumuzu keşfedin." />
      <aside className="card" style={{ padding: 'var(--space-4)', height: 'fit-content' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 'var(--space-4)' }}>
          <SlidersHorizontal size={16} color="var(--brand-500)" />
          <h3 style={{ margin: 0, fontSize: 'var(--text-base)' }}>Filtreler</h3>
        </div>

        <div style={{ fontSize: 'var(--text-xs)', fontWeight: 'var(--fw-bold)', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 'var(--space-2)' }}>Kategoriler</div>
        <button
          onClick={() => updateParam('category', '')}
          style={{ display: 'block', width: '100%', textAlign: 'left', padding: '7px 10px', borderRadius: 'var(--radius-sm)', border: 'none', background: !category ? 'var(--brand-50)' : 'transparent', color: !category ? 'var(--brand-700)' : 'var(--text)', fontWeight: !category ? 700 : 400, fontSize: 'var(--text-sm)' }}
        >
          Tümü
        </button>
        {tree.map(node => <CategoryNode key={node.id} node={node} activeSlug={category} onSelect={s => updateParam('category', s)} />)}

        <div style={{ fontSize: 'var(--text-xs)', fontWeight: 'var(--fw-bold)', color: 'var(--text-muted)', textTransform: 'uppercase', margin: 'var(--space-4) 0 var(--space-2)' }}>Fiyat Aralığı (₺)</div>
        <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
          <input className="input" type="number" placeholder="Min" value={minPrice} onChange={e => setMinPrice(e.target.value)} style={{ padding: '8px 10px' }} />
          <input className="input" type="number" placeholder="Maks" value={maxPrice} onChange={e => setMaxPrice(e.target.value)} style={{ padding: '8px 10px' }} />
        </div>
        <button className="btn secondary sm" onClick={applyPriceRange} style={{ width: '100%' }}>Uygula</button>

        {hasActiveFilters && (
          <button className="btn ghost sm" onClick={clearFilters} style={{ width: '100%', marginTop: 'var(--space-4)' }}>Filtreleri Temizle</button>
        )}
      </aside>

      <div>
        <div style={{ display: 'flex', gap: 12, marginBottom: 'var(--space-6)' }}>
          <input
            className="input"
            placeholder="Ürün ara..."
            defaultValue={search}
            onKeyDown={e => { if (e.key === 'Enter') updateParam('search', e.target.value) }}
          />
          <select className="input" style={{ width: 220 }} value={sort} onChange={e => updateParam('sort', e.target.value)}>
            <option value="">Sıralama</option>
            <option value="newest">En Yeni</option>
            <option value="price_asc">Fiyat: Düşükten Yükseğe</option>
            <option value="price_desc">Fiyat: Yüksekten Düşüğe</option>
          </select>
        </div>

        {loading ? (
          <p>Yükleniyor...</p>
        ) : result.products.length === 0 ? (
          <p style={{ color: 'var(--text-muted)' }}>Ürün bulunamadı.</p>
        ) : (
          <>
            <div className="grid products">
              {result.products.map(p => <ProductCard key={p.id} product={p} />)}
            </div>
            {result.totalPages > 1 && (
              <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginTop: 'var(--space-6)' }}>
                {Array.from({ length: result.totalPages }, (_, i) => i + 1).map(p => (
                  <button
                    key={p}
                    onClick={() => updateParam('page', String(p))}
                    className={p === page ? 'btn sm' : 'btn secondary sm'}
                  >
                    {p}
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
