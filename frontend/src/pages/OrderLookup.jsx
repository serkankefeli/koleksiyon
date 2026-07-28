import { useState } from 'react'
import api from '../api/axios'
import OrderSummary from '../components/OrderSummary'

export default function OrderLookup() {
  const [orderNumber, setOrderNumber] = useState('')
  const [email, setEmail] = useState('')
  const [order, setOrder] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setOrder(null)
    setLoading(true)
    try {
      const { data } = await api.get(`/checkout/order/${orderNumber.trim()}`, { params: { email: email.trim() } })
      setOrder(data)
    } catch (err) {
      setError(err.response?.data?.message || 'Sipariş bulunamadı.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{ maxWidth: 640, margin: '0 auto' }}>
      <h1 style={{ marginBottom: 20 }}>Siparişimi Bul</h1>
      <form onSubmit={handleSubmit} className="card" style={{ padding: 20, display: 'flex', gap: 12, marginBottom: 24 }}>
        <input className="input" placeholder="Sipariş No (örn. KLK-1001)" required value={orderNumber} onChange={e => setOrderNumber(e.target.value)} />
        <input className="input" type="email" placeholder="E-posta" required value={email} onChange={e => setEmail(e.target.value)} />
        <button className="btn" type="submit" disabled={loading}>{loading ? '...' : 'Bul'}</button>
      </form>
      {error && <p style={{ color: 'var(--danger)' }}>{error}</p>}
      {order && <OrderSummary order={order} />}
    </div>
  )
}
