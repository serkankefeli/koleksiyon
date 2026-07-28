import { useEffect, useState } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import api from '../api/axios'
import OrderSummary from '../components/OrderSummary'

export default function OrderConfirmation() {
  const [searchParams] = useSearchParams()
  const orderNumber = searchParams.get('order')
  const email = searchParams.get('email')
  const [order, setOrder] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!orderNumber || !email) { setError('Sipariş bilgisi eksik.'); return }
    api.get(`/checkout/order/${orderNumber}`, { params: { email } })
      .then(r => setOrder(r.data))
      .catch(() => setError('Sipariş bulunamadı.'))
  }, [orderNumber, email])

  if (error) return <p style={{ color: 'var(--danger)' }}>{error}</p>
  if (!order) return <p>Yükleniyor...</p>

  return (
    <div style={{ maxWidth: 640, margin: '0 auto' }}>
      <div style={{ textAlign: 'center', marginBottom: 24 }}>
        <div style={{ fontSize: 40 }}>✅</div>
        <h1 style={{ marginBottom: 8 }}>Siparişiniz Alındı!</h1>
        <p style={{ color: 'var(--text-muted)' }}>Sipariş detaylarınızı e-posta adresinize gönderdik.</p>
      </div>
      <OrderSummary order={order} />
      <div style={{ textAlign: 'center', marginTop: 24 }}>
        <Link to="/urunler" className="btn secondary">Alışverişe Devam Et</Link>
      </div>
    </div>
  )
}
