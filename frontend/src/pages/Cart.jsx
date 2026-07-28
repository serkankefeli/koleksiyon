import { Link, useNavigate } from 'react-router-dom'
import useCart from '../hooks/useCart'
import ImgOrEmoji from '../components/ImgOrEmoji'

function formatPrice(n) {
  return '₺' + Number(n).toLocaleString('tr-TR')
}

export default function Cart() {
  const { items, updateQty, removeItem, subtotal } = useCart()
  const navigate = useNavigate()

  if (items.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: '60px 0' }}>
        <p style={{ marginBottom: 16, color: 'var(--text-muted)' }}>Sepetiniz boş.</p>
        <Link to="/urunler" className="btn">Ürünlere Göz At</Link>
      </div>
    )
  }

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 32 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {items.map(item => (
          <div key={item.variantId} className="card" style={{ display: 'flex', gap: 16, padding: 16, alignItems: 'center' }}>
            <ImgOrEmoji src={item.image} style={{ width: 72, height: 72, borderRadius: 8 }} />
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 600 }}>{item.productName}</div>
              {item.variantLabel && <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>{item.variantLabel}</div>}
              <div style={{ fontWeight: 700, color: 'var(--brand)', marginTop: 4 }}>{formatPrice(item.price)}</div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', border: '1px solid var(--border)', borderRadius: 8 }}>
              <button onClick={() => updateQty(item.variantId, item.qty - 1)} style={{ padding: '6px 12px', background: 'transparent' }}>-</button>
              <span style={{ padding: '0 10px' }}>{item.qty}</span>
              <button onClick={() => updateQty(item.variantId, item.qty + 1)} style={{ padding: '6px 12px', background: 'transparent' }}>+</button>
            </div>
            <button onClick={() => removeItem(item.variantId)} style={{ color: 'var(--danger)', background: 'transparent' }}>Kaldır</button>
          </div>
        ))}
      </div>

      <div className="card" style={{ padding: 20, height: 'fit-content' }}>
        <h3 style={{ marginBottom: 16 }}>Sipariş Özeti</h3>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 20 }}>
          <span>Ara Toplam</span>
          <span style={{ fontWeight: 700 }}>{formatPrice(subtotal)}</span>
        </div>
        <button className="btn" style={{ width: '100%' }} onClick={() => navigate('/checkout')}>Siparişi Tamamla</button>
      </div>
    </div>
  )
}
