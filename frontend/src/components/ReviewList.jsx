import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../api/axios'
import useCustomerAuth from '../hooks/useCustomerAuth'
import StarRating from './StarRating'

export default function ReviewList({ productId }) {
  const { user } = useCustomerAuth()
  const [data, setData] = useState({ reviews: [], avgRating: 0, reviewCount: 0 })
  const [rating, setRating] = useState(5)
  const [comment, setComment] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const load = () => api.get(`/reviews/product/${productId}`).then(r => setData(r.data)).catch(() => {})
  useEffect(() => { load() }, [productId])

  const myReview = user ? data.reviews.find(r => r.customerName === user.name) : null

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      await api.post('/reviews', { productId, rating, comment })
      setComment('')
      load()
    } catch (err) {
      setError(err.response?.data?.message || 'Yorum gönderilemedi.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div style={{ marginTop: 40 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
        <h2 style={{ margin: 0 }}>Değerlendirmeler</h2>
        {data.reviewCount > 0 && (
          <>
            <StarRating value={data.avgRating} readOnly size={18} />
            <span style={{ color: 'var(--text-muted)', fontSize: 14 }}>{data.avgRating} ({data.reviewCount} değerlendirme)</span>
          </>
        )}
      </div>

      {user ? (
        !myReview && (
          <form onSubmit={handleSubmit} className="card" style={{ padding: 16, marginBottom: 20, display: 'flex', flexDirection: 'column', gap: 10 }}>
            {error && <div style={{ color: 'var(--danger)', fontSize: 14 }}>{error}</div>}
            <StarRating value={rating} onChange={setRating} size={24} />
            <textarea className="input" rows={3} placeholder="Ürün hakkında düşünceleriniz (opsiyonel)" value={comment} onChange={e => setComment(e.target.value)} />
            <button className="btn secondary" type="submit" disabled={submitting} style={{ alignSelf: 'flex-start' }}>
              {submitting ? 'Gönderiliyor...' : 'Yorumu Gönder'}
            </button>
          </form>
        )
      ) : (
        <p style={{ color: 'var(--text-muted)', marginBottom: 20 }}>
          Yorum yapmak için <Link to="/hesap/giris" style={{ color: 'var(--brand)', fontWeight: 600 }}>giriş yapın</Link>.
        </p>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {data.reviews.map(r => (
          <div key={r.id} className="card" style={{ padding: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
              <div style={{ fontWeight: 600 }}>
                {r.customerName}
                {r.verifiedPurchase && <span style={{ marginLeft: 8, fontSize: 11, color: 'var(--success)', fontWeight: 700 }}>✓ DOĞRULANMIŞ ALIŞVERİŞ</span>}
              </div>
              <StarRating value={r.rating} readOnly />
            </div>
            {r.comment && <div style={{ color: 'var(--text-muted)' }}>{r.comment}</div>}
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 6 }}>{new Date(r.createdAt).toLocaleDateString('tr-TR')}</div>
          </div>
        ))}
        {data.reviews.length === 0 && <p style={{ color: 'var(--text-muted)' }}>Henüz değerlendirme yok. İlk yorumu siz yapın!</p>}
      </div>
    </div>
  )
}
