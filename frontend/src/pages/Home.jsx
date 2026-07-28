import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ShieldCheck, Truck, Gem } from 'lucide-react'
import api from '../api/axios'
import ProductCard from '../components/ProductCard'
import Seo from '../components/Seo'
import buildTree from '../utils/buildTree'

const TRUST_ITEMS = [
  { icon: Gem, text: 'Doğal taş, el işçiliği' },
  { icon: ShieldCheck, text: 'Güvenli ödeme (iyzico)' },
  { icon: Truck, text: 'Hızlı kargo' },
]

export default function Home() {
  const [categories, setCategories] = useState([])
  const [selectedCategory, setSelectedCategory] = useState('')
  const [campaignProducts, setCampaignProducts] = useState([])
  const [featuredProducts, setFeaturedProducts] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get('/categories').then(r => setCategories(r.data)).catch(() => {})
  }, [])

  useEffect(() => {
    setLoading(true)
    const params = { pageSize: 8, category: selectedCategory || undefined }
    Promise.all([
      api.get('/catalog/products', { params: { ...params, campaign: 'true' } }),
      api.get('/catalog/products', { params: { ...params, featured: 'true' } }),
    ]).then(([campaignRes, featuredRes]) => {
      setCampaignProducts(campaignRes.data.products)
      setFeaturedProducts(featuredRes.data.products)
    }).catch(() => {}).finally(() => setLoading(false))
  }, [selectedCategory])

  const topLevelCategories = buildTree(categories)

  return (
    <div>
      <Seo />
      <section
        className="card"
        style={{
          padding: 'var(--space-16) var(--space-8)', textAlign: 'center', marginBottom: 'var(--space-12)',
          background: `radial-gradient(circle at 30% 20%, var(--brand-100), transparent 55%), radial-gradient(circle at 80% 80%, var(--accent-100), transparent 45%), var(--surface-alt)`,
          border: 'none',
        }}
      >
        <h1 style={{ fontSize: 'var(--text-4xl)', marginBottom: 'var(--space-4)', color: 'var(--brand-800)' }}>
          Doğal Taş ve El Yapımı<br />Tesbih Koleksiyonu
        </h1>
        <p style={{ color: 'var(--text-muted)', marginBottom: 'var(--space-8)', fontSize: 'var(--text-lg)' }}>
          Kehribar, oltu taşı ve daha fazlası — her zevke uygun tesbihler.
        </p>
        <Link to="/urunler" className="btn">Tüm Ürünleri Gör</Link>

        <div style={{ display: 'flex', justifyContent: 'center', gap: 'var(--space-8)', marginTop: 'var(--space-12)', flexWrap: 'wrap' }}>
          {TRUST_ITEMS.map(({ icon: Icon, text }) => (
            <div key={text} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', color: 'var(--gray-700)', fontSize: 'var(--text-sm)', fontWeight: 'var(--fw-medium)' }}>
              <Icon size={18} color="var(--brand-500)" />
              {text}
            </div>
          ))}
        </div>
      </section>

      {/* Kategori vitrin şeridi */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 'var(--space-8)' }}>
        <button
          onClick={() => setSelectedCategory('')}
          className={selectedCategory === '' ? 'btn sm' : 'btn secondary sm'}
        >
          Tümü
        </button>
        {topLevelCategories.map(c => (
          <button
            key={c.id}
            onClick={() => setSelectedCategory(c.slug)}
            className={selectedCategory === c.slug ? 'btn sm' : 'btn secondary sm'}
          >
            {c.name}
          </button>
        ))}
      </div>

      {loading ? (
        <p>Yükleniyor...</p>
      ) : (
        <>
          {campaignProducts.length > 0 && (
            <section style={{ marginBottom: 'var(--space-12)' }}>
              <h2 style={{ marginBottom: 'var(--space-4)', display: 'flex', alignItems: 'center', gap: 10 }}>
                Kampanyalı Ürünler <span className="badge brand">FIRSAT</span>
              </h2>
              <div className="grid products">
                {campaignProducts.map(p => <ProductCard key={p.id} product={p} />)}
              </div>
            </section>
          )}

          <section>
            <h2 style={{ marginBottom: 'var(--space-4)' }}>Öne Çıkanlar</h2>
            {featuredProducts.length === 0 ? (
              <p style={{ color: 'var(--text-muted)' }}>Bu kategoride öne çıkan ürün yok.</p>
            ) : (
              <div className="grid products">
                {featuredProducts.map(p => <ProductCard key={p.id} product={p} />)}
              </div>
            )}
          </section>

          {campaignProducts.length === 0 && featuredProducts.length === 0 && (
            <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: 'var(--space-8) 0' }}>
              Bu kategoride henüz öne çıkan veya kampanyalı ürün yok. <Link to="/urunler" style={{ color: 'var(--brand)', fontWeight: 600 }}>Tüm ürünlere göz atın →</Link>
            </p>
          )}
        </>
      )}
    </div>
  )
}
