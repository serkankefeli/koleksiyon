import { useEffect, useState } from 'react'
import api from '../../api/axios'
import StarRating from '../../components/StarRating'

export default function Reviews() {
  const [reviews, setReviews] = useState([])
  const [loading, setLoading] = useState(true)

  const load = () => api.get('/reviews').then(r => setReviews(r.data)).catch(() => {}).finally(() => setLoading(false))
  useEffect(() => { load() }, [])

  const handleDelete = async (id) => {
    if (!confirm('Bu yorumu silmek istediğinize emin misiniz?')) return
    await api.delete(`/reviews/${id}`)
    load()
  }

  if (loading) return <p>Yükleniyor...</p>

  return (
    <div>
      <h1 style={{ marginBottom: 24 }}>Yorumlar</h1>
      <div className="card">
        {reviews.map(r => (
          <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 16, padding: 14, borderBottom: '1px solid var(--border)' }}>
            <div style={{ width: 160, fontWeight: 600 }}>{r.productName}</div>
            <div style={{ width: 120 }}>{r.customerName}</div>
            <StarRating value={r.rating} readOnly />
            <div style={{ flex: 1, color: 'var(--text-muted)', fontSize: 14 }}>{r.comment}</div>
            {r.verifiedPurchase && <span style={{ fontSize: 11, color: 'var(--success)', fontWeight: 700 }}>✓ DOĞRULANMIŞ</span>}
            <button onClick={() => handleDelete(r.id)} style={{ color: 'var(--danger)', background: 'transparent' }}>Sil</button>
          </div>
        ))}
        {reviews.length === 0 && <div style={{ padding: 14, color: 'var(--text-muted)' }}>Henüz yorum yok.</div>}
      </div>
    </div>
  )
}
