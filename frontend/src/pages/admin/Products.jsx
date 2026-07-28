import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../../api/axios'
import ImgOrEmoji from '../../components/ImgOrEmoji'

export default function Products() {
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)

  const load = () => api.get('/products').then(r => setProducts(r.data)).catch(() => {}).finally(() => setLoading(false))
  useEffect(() => { load() }, [])

  const handleDelete = async (id) => {
    if (!confirm('Bu ürünü silmek istediğinize emin misiniz?')) return
    await api.delete(`/products/${id}`)
    load()
  }

  if (loading) return <p>Yükleniyor...</p>

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <h1>Ürünler</h1>
        <Link to="/admin/urunler/yeni" className="btn">+ Yeni Ürün</Link>
      </div>

      <div className="card">
        {products.map(p => {
          const primary = p.images.find(i => i.isPrimary) || p.images[0]
          const prices = p.variants.map(v => v.price)
          const totalStock = p.variants.reduce((s, v) => s + v.stock, 0)
          return (
            <div key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 16, padding: 14, borderBottom: '1px solid var(--border)' }}>
              <ImgOrEmoji src={primary?.url} style={{ width: 48, height: 48, borderRadius: 8 }} />
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 600 }}>{p.name}</div>
                <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>{p.categoryName || 'Kategorisiz'} · {p.variants.length} varyant</div>
              </div>
              <div style={{ width: 120, fontSize: 14 }}>
                {prices.length ? `₺${Math.min(...prices).toLocaleString('tr-TR')} – ₺${Math.max(...prices).toLocaleString('tr-TR')}` : '—'}
              </div>
              <div style={{ width: 90, fontSize: 14, color: totalStock > 0 ? 'var(--success)' : 'var(--danger)' }}>{totalStock} adet</div>
              <div style={{ width: 80, fontSize: 13, color: p.active ? 'var(--success)' : 'var(--text-muted)' }}>{p.active ? 'Aktif' : 'Pasif'}</div>
              <Link to={`/admin/urunler/${p.id}`} className="btn secondary" style={{ padding: '6px 14px' }}>Düzenle</Link>
              <button onClick={() => handleDelete(p.id)} style={{ color: 'var(--danger)', background: 'transparent' }}>Sil</button>
            </div>
          )
        })}
        {products.length === 0 && <div style={{ padding: 14, color: 'var(--text-muted)' }}>Henüz ürün yok.</div>}
      </div>
    </div>
  )
}
