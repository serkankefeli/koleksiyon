import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../../api/axios'

export default function StockNotifications() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get('/stock-notifications')
      .then(r => setItems(r.data))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <p>Yükleniyor...</p>

  return (
    <div>
      <h1 style={{ marginBottom: 6 }}>Stok Bildirimleri</h1>
      <p style={{ color: 'var(--text-muted)', marginBottom: 20 }}>Müşterilerin beklediği varyantlar ve e-posta gönderim durumu.</p>
      <div className="card">
        {items.map(item => (
          <div key={item.id} style={{ display: 'flex', alignItems: 'center', gap: 16, padding: 14, borderBottom: '1px solid var(--border)' }}>
            <div style={{ flex: 1 }}>
              <Link to={`/admin/urunler/${item.productId}`} style={{ fontWeight: 700, color: 'var(--brand)' }}>{item.productName}</Link>
              <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>{item.variantLabel || item.sku} · {item.email}</div>
            </div>
            <div>{item.stock} adet</div>
            <span className={`badge ${item.notified ? 'success' : 'warning'}`}>{item.notified ? 'Gönderildi' : 'Bekliyor'}</span>
          </div>
        ))}
        {!items.length && <div style={{ padding: 20, color: 'var(--text-muted)' }}>Bekleyen stok bildirimi yok.</div>}
      </div>
    </div>
  )
}
