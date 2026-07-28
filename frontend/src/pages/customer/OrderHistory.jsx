import { useEffect, useState } from 'react'
import api from '../../api/axios'
import OrderSummary from '../../components/OrderSummary'

const PAYMENT_LABELS = { pending: 'Ödeme Bekleniyor', paid: 'Ödendi', failed: 'Ödeme Başarısız', expired: 'Süresi Doldu', refunded: 'İade Edildi' }

function formatPrice(n) {
  return '₺' + Number(n).toLocaleString('tr-TR')
}

export default function OrderHistory() {
  const [orders, setOrders] = useState([])
  const [expanded, setExpanded] = useState(null)
  const [detail, setDetail] = useState(null)
  const [loading, setLoading] = useState(true)
  const [returns, setReturns] = useState([])
  const [reasons, setReasons] = useState({})
  const [submitting, setSubmitting] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    Promise.all([api.get('/customers/orders'), api.get('/returns/mine')])
      .then(([ordersRes, returnsRes]) => {
        setOrders(ordersRes.data)
        setReturns(returnsRes.data)
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const toggle = async (order) => {
    if (expanded === order.id) { setExpanded(null); return }
    setExpanded(order.id)
    const { data } = await api.get(`/customers/orders/${order.id}`)
    setDetail(data)
  }

  const requestReturn = async (orderId) => {
    setSubmitting(orderId)
    setMessage('')
    try {
      const { data } = await api.post('/returns', { orderId, reason: reasons[orderId] || '' })
      setReturns(prev => [data, ...prev])
      setMessage('İade talebiniz alındı.')
    } catch (err) {
      setMessage(err.response?.data?.message || 'İade talebi gönderilemedi.')
    } finally {
      setSubmitting('')
    }
  }

  if (loading) return <p>Yükleniyor...</p>
  if (!orders.length) return <p style={{ color: 'var(--text-muted)' }}>Henüz siparişiniz yok.</p>

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {orders.map(o => (
        <div key={o.id}>
          <button
            onClick={() => toggle(o)}
            className="card"
            style={{ width: '100%', padding: 16, display: 'flex', justifyContent: 'space-between', textAlign: 'left', background: 'none' }}
          >
            <div>
              <div style={{ fontWeight: 700 }}>{o.orderNumber}</div>
              <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>{new Date(o.createdAt).toLocaleDateString('tr-TR')}</div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontWeight: 700 }}>{formatPrice(o.total)}</div>
              <div style={{ fontSize: 13, color: o.paymentStatus === 'paid' ? 'var(--success)' : 'var(--text-muted)' }}>
                {PAYMENT_LABELS[o.paymentStatus] || o.paymentStatus}
              </div>
            </div>
          </button>
          {expanded === o.id && detail && (
            <div style={{ marginTop: 8 }}>
              <OrderSummary order={detail} />
              {(() => {
                const request = returns.find(item => item.orderId === o.id)
                if (request) {
                  return (
                    <div className="card" style={{ padding: 14, marginTop: 10 }}>
                      <strong>İade talebi: {request.status}</strong>
                      {request.adminNote && <p style={{ color: 'var(--text-muted)', marginTop: 6 }}>{request.adminNote}</p>}
                    </div>
                  )
                }
                if (o.paymentStatus !== 'paid' || o.fulfillmentStatus === 'cancelled') return null
                return (
                  <div className="card" style={{ padding: 14, marginTop: 10 }}>
                    <strong>İade talebi oluştur</strong>
                    <textarea
                      className="input"
                      rows={3}
                      placeholder="İade nedeninizi en az 10 karakterle açıklayın"
                      value={reasons[o.id] || ''}
                      onChange={e => setReasons(prev => ({ ...prev, [o.id]: e.target.value }))}
                      style={{ margin: '10px 0' }}
                    />
                    <button className="btn secondary sm" disabled={submitting === o.id} onClick={() => requestReturn(o.id)}>
                      {submitting === o.id ? 'Gönderiliyor…' : 'Talebi Gönder'}
                    </button>
                  </div>
                )
              })()}
              {message && <div style={{ marginTop: 8, color: 'var(--text-muted)' }}>{message}</div>}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
