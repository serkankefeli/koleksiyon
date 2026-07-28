import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../../api/axios'
import ImgOrEmoji from '../../components/ImgOrEmoji'

function ProductThumb({ product }) {
  const primary = product.images?.find(i => i.isPrimary) || product.images?.[0]
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <ImgOrEmoji src={primary?.url} style={{ width: 36, height: 36, borderRadius: 6, flexShrink: 0 }} />
      <span style={{ fontWeight: 600 }}>{product.name}</span>
    </div>
  )
}

export default function Marketplace() {
  const [products, setProducts] = useState([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [savingId, setSavingId] = useState(null)
  const [copiedFeed, setCopiedFeed] = useState('')

  const load = () => api.get('/products').then(r => setProducts(r.data)).catch(() => {}).finally(() => setLoading(false))
  useEffect(() => { load() }, [])

  const toggleFlag = async (product, field) => {
    setSavingId(product.id)
    await api.put(`/products/${product.id}`, { [field]: !product[field] }).catch(() => {})
    await load()
    setSavingId(null)
  }

  const updateSortOrder = async (product, value) => {
    await api.put(`/products/${product.id}`, { sortOrder: Number(value) || 0 }).catch(() => {})
    load()
  }

  const copyToClipboard = (text, feedName) => {
    navigator.clipboard.writeText(text)
    setCopiedFeed(feedName)
    setTimeout(() => setCopiedFeed(''), 2000)
  }

  const campaignProducts = products.filter(p => p.isCampaign)
  const featuredProducts = products.filter(p => p.featured)
  const filtered = products
    .filter(p => p.name.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => a.sortOrder - b.sortOrder)

  const origin = window.location.origin
  const googleXmlUrl = `${origin}/api/feeds/google.xml`
  const trendyolXmlUrl = `${origin}/api/feeds/trendyol.xml`

  if (loading) return <p>Yükleniyor...</p>

  return (
    <div>
      <h1 style={{ marginBottom: 8 }}>Pazar Yeri & XML Yönetimi</h1>
      <p style={{ color: 'var(--text-muted)', marginBottom: 24 }}>
        Google Shopping, Trendyol canlı XML feed bağlantılarını ve ana sayfadaki özel ürün gruplarını buradan yönetin.
      </p>

      {/* XML Entegrasyon Kartı */}
      <div className="card" style={{ padding: 20, marginBottom: 24, background: '#f8fafc' }}>
        <h3 style={{ marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
          📡 Canlı XML Feed Entegrasyon Bağlantıları
        </h3>
        <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 16 }}>
          Bu bağlantıları Google Merchant Center, Trendyol veya diğer pazaryerlerine ürün katalog beslemesi olarak tanımlayabilirsiniz.
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
          <div style={{ background: '#fff', padding: 12, borderRadius: 8, border: '1px solid var(--border)' }}>
            <div style={{ fontWeight: 600, marginBottom: 6 }}>🔍 Google Shopping XML Feed</div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <input className="input" readOnly value={googleXmlUrl} style={{ fontSize: 12, fontFamily: 'monospace' }} />
              <button
                type="button"
                className="btn sm"
                onClick={() => copyToClipboard(googleXmlUrl, 'google')}
              >
                {copiedFeed === 'google' ? 'Kopyalandı ✓' : 'Kopyala'}
              </button>
            </div>
          </div>

          <div style={{ background: '#fff', padding: 12, borderRadius: 8, border: '1px solid var(--border)' }}>
            <div style={{ fontWeight: 600, marginBottom: 6 }}>🛍️ Trendyol Pazaryeri XML Feed</div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <input className="input" readOnly value={trendyolXmlUrl} style={{ fontSize: 12, fontFamily: 'monospace' }} />
              <button
                type="button"
                className="btn sm"
                onClick={() => copyToClipboard(trendyolXmlUrl, 'trendyol')}
              >
                {copiedFeed === 'trendyol' ? 'Kopyalandı ✓' : 'Kopyala'}
              </button>
            </div>
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 32 }}>
        <div className="card" style={{ padding: 20 }}>
          <h3 style={{ marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
            Kampanyalı Ürünler <span className="badge brand">{campaignProducts.length}</span>
          </h3>
          {campaignProducts.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>Henüz kampanyalı ürün yok. Aşağıdaki listeden ekleyebilirsin.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {campaignProducts.map(p => (
                <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <ProductThumb product={p} />
                  <button className="btn ghost sm" onClick={() => toggleFlag(p, 'isCampaign')} disabled={savingId === p.id}>Kaldır</button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card" style={{ padding: 20 }}>
          <h3 style={{ marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
            Öne Çıkan Ürünler <span className="badge success">{featuredProducts.length}</span>
          </h3>
          {featuredProducts.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>Henüz öne çıkan ürün yok. Aşağıdaki listeden ekleyebilirsin.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {featuredProducts.map(p => (
                <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <ProductThumb product={p} />
                  <button className="btn ghost sm" onClick={() => toggleFlag(p, 'featured')} disabled={savingId === p.id}>Kaldır</button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <input
        className="input"
        placeholder="Ürün ara..."
        value={search}
        onChange={e => setSearch(e.target.value)}
        style={{ maxWidth: 320, marginBottom: 16 }}
      />

      <div className="card">
        <div style={{ display: 'flex', gap: 16, padding: '10px 16px', borderBottom: '1px solid var(--border)', fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
          <div style={{ flex: 1 }}>Ürün</div>
          <div style={{ width: 90, textAlign: 'center' }}>Sıra</div>
          <div style={{ width: 110, textAlign: 'center' }}>Kampanyalı</div>
          <div style={{ width: 110, textAlign: 'center' }}>Öne Çıkan</div>
        </div>
        {filtered.map(p => (
          <div key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '12px 16px', borderBottom: '1px solid var(--border)' }}>
            <div style={{ flex: 1 }}>
              <Link to={`/admin/urunler/${p.id}`} style={{ color: 'var(--brand)' }}>
                <ProductThumb product={p} />
              </Link>
            </div>
            <input
              type="number"
              className="input"
              defaultValue={p.sortOrder}
              onBlur={e => updateSortOrder(p, e.target.value)}
              style={{ width: 90, textAlign: 'center', padding: '6px 8px' }}
            />
            <div style={{ width: 110, textAlign: 'center' }}>
              <input type="checkbox" checked={p.isCampaign} onChange={() => toggleFlag(p, 'isCampaign')} disabled={savingId === p.id} />
            </div>
            <div style={{ width: 110, textAlign: 'center' }}>
              <input type="checkbox" checked={p.featured} onChange={() => toggleFlag(p, 'featured')} disabled={savingId === p.id} />
            </div>
          </div>
        ))}
        {filtered.length === 0 && <div style={{ padding: 16, color: 'var(--text-muted)' }}>Ürün bulunamadı.</div>}
      </div>
    </div>
  )
}
