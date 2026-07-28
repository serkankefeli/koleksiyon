import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import api from '../api/axios'
import useCart from '../hooks/useCart'
import useCustomerAuth from '../hooks/useCustomerAuth'
import CouponField from '../components/CouponField'

function formatPrice(n) {
  return '₺' + Number(n).toLocaleString('tr-TR')
}

const ERROR_MESSAGES = {
  payment_failed: 'Ödeme başarısız oldu. Lütfen tekrar deneyin.',
  no_token: 'Ödeme oturumu bulunamadı. Lütfen tekrar deneyin.',
  config_missing: 'Ödeme sistemi şu anda kullanılamıyor. Lütfen daha sonra tekrar deneyin.',
  order_not_found: 'Sipariş bulunamadı. Lütfen tekrar deneyin.',
  verification_pending: 'Ödeme sonucu henüz doğrulanamadı. Siparişiniz beklemede; kısa süre sonra tekrar kontrol edin.',
  manual_review: 'Ödeme alındı ancak stok rezervasyonu kapanmış görünüyor. Siparişiniz manuel olarak incelenecek.',
}

export default function Checkout() {
  const { items, subtotal, clearCart } = useCart()
  const { user } = useCustomerAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [form, setForm] = useState({ name: '', email: '', phone: '', address: '', city: '', district: '', note: '' })
  const [addresses, setAddresses] = useState([])
  const [selectedAddressId, setSelectedAddressId] = useState('')
  const [appliedCoupon, setAppliedCoupon] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(ERROR_MESSAGES[searchParams.get('error')] || '')

  // Girişli müşteri için ad/e-posta ve kayıtlı adresleri doldur (otomatik gönderim değil)
  useEffect(() => {
    if (!user) return
    setForm(prev => ({ ...prev, name: prev.name || user.name, email: prev.email || user.email, phone: prev.phone || user.phone || '' }))
    api.get('/customers/addresses').then(r => {
      setAddresses(r.data)
      const def = r.data.find(a => a.isDefault) || r.data[0]
      if (def) applyAddress(def)
    }).catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  const applyAddress = (addr) => {
    setSelectedAddressId(addr.id)
    setForm(prev => ({ ...prev, phone: addr.phone, address: addr.address, city: addr.city, district: addr.district }))
  }

  if (items.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: '60px 0' }}>
        <p style={{ marginBottom: 16, color: 'var(--text-muted)' }}>Sepetiniz boş.</p>
        <Link to="/urunler" className="btn">Ürünlere Göz At</Link>
      </div>
    )
  }

  const update = (key) => (e) => setForm(prev => ({ ...prev, [key]: e.target.value }))
  const discountAmount = appliedCoupon?.discountAmount || 0
  const estimatedTotal = subtotal - discountAmount

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const { data } = await api.post('/checkout', {
        items: items.map(i => ({ variantId: i.variantId, qty: i.qty })),
        customer: { name: form.name, email: form.email, phone: form.phone },
        shipping: { address: form.address, city: form.city, district: form.district },
        note: form.note,
        couponCode: appliedCoupon?.code,
      })

      if (data.mode === 'demo') {
        clearCart()
        navigate(`/order-confirmation?order=${data.orderNumber}&email=${encodeURIComponent(form.email)}`)
        return
      }

      clearCart()
      window.location.href = data.paymentPageUrl
    } catch (err) {
      if (err.response?.data?.couponInvalid) setAppliedCoupon(null)
      setError(err.response?.data?.message || 'Bir hata oluştu, lütfen tekrar deneyin.')
      setSubmitting(false)
    }
  }

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 32 }}>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <h2>Teslimat Bilgileri</h2>
        {error && <div style={{ background: '#fee2e2', color: 'var(--danger)', padding: 12, borderRadius: 8 }}>{error}</div>}

        {user && addresses.length > 0 && (
          <select className="input" value={selectedAddressId} onChange={e => applyAddress(addresses.find(a => a.id === e.target.value))}>
            {addresses.map(a => <option key={a.id} value={a.id}>{a.label} — {a.address}, {a.city}</option>)}
          </select>
        )}

        <input className="input" placeholder="Ad Soyad" required value={form.name} onChange={update('name')} />
        <input className="input" type="email" placeholder="E-posta" required value={form.email} onChange={update('email')} />
        <input className="input" placeholder="Telefon" required value={form.phone} onChange={update('phone')} />
        <input className="input" placeholder="Adres" required value={form.address} onChange={update('address')} />
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <input className="input" placeholder="Şehir" required value={form.city} onChange={update('city')} />
          <input className="input" placeholder="İlçe" value={form.district} onChange={update('district')} />
        </div>
        <textarea className="input" placeholder="Sipariş notu (opsiyonel)" rows={3} value={form.note} onChange={update('note')} />

        <button className="btn" type="submit" disabled={submitting}>
          {submitting ? 'İşleniyor...' : 'Ödemeye Geç'}
        </button>
      </form>

      <div className="card" style={{ padding: 20, height: 'fit-content', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div>
          <h3 style={{ marginBottom: 16 }}>Sipariş Özeti</h3>
          {items.map(item => (
            <div key={item.variantId} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, marginBottom: 8 }}>
              <span>{item.productName} × {item.qty}</span>
              <span>{formatPrice(item.price * item.qty)}</span>
            </div>
          ))}
          <div style={{ borderTop: '1px solid var(--border)', marginTop: 12, paddingTop: 12, display: 'flex', justifyContent: 'space-between' }}>
            <span>Ara Toplam</span>
            <span>{formatPrice(subtotal)}</span>
          </div>
          {discountAmount > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--success)', marginTop: 4 }}>
              <span>İndirim</span>
              <span>-{formatPrice(discountAmount)}</span>
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, marginTop: 4, fontSize: 16 }}>
            <span>Tahmini Toplam</span>
            <span>{formatPrice(estimatedTotal)}</span>
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 8 }}>Kargo ücreti ödeme sayfasında hesaplanır.</div>
        </div>

        <CouponField
          subtotal={subtotal}
          applied={appliedCoupon}
          onApply={setAppliedCoupon}
          onRemove={() => setAppliedCoupon(null)}
        />
      </div>
    </div>
  )
}
