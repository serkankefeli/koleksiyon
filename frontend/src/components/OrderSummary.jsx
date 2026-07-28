function formatPrice(n) {
  return '₺' + Number(n).toLocaleString('tr-TR')
}

const PAYMENT_LABELS = { pending: 'Ödeme Bekleniyor', paid: 'Ödendi', failed: 'Ödeme Başarısız', expired: 'Süresi Doldu', refunded: 'İade Edildi' }
const FULFILLMENT_LABELS = { processing: 'Hazırlanıyor', shipped: 'Kargoya Verildi', delivered: 'Teslim Edildi', cancelled: 'İptal Edildi' }

const CARRIER_NAMES = {
  yurtici: 'Yurtiçi Kargo',
  aras: 'Aras Kargo',
  mng: 'MNG Kargo',
  surat: 'Sürat Kargo',
  ptt: 'PTT Kargo'
}

function getTrackingUrl(carrierId, trackingNumber) {
  if (!trackingNumber) return null
  const code = encodeURIComponent(trackingNumber)
  switch (carrierId) {
    case 'yurtici':
      return `https://www.yurticikargo.com/tr/online-servisler/kargo-takibi?code=${code}`
    case 'aras':
      return `https://www.araskargo.com.tr/kargo-takip?code=${code}`
    case 'mng':
      return `https://www.mngkargo.com.tr/kargotakip?code=${code}`
    case 'surat':
      return `https://www.suratkargo.com.tr/KargoTakip/?kargotakipno=${code}`
    case 'ptt':
      return `https://gonderitakip.ptt.gov.tr/Track/Detail?id=${code}`
    default:
      return `https://www.yurticikargo.com/tr/online-servisler/kargo-takibi?code=${code}`
  }
}

export default function OrderSummary({ order }) {
  const trackingUrl = getTrackingUrl(order.carrier || 'yurtici', order.trackingNumber)
  const carrierName = CARRIER_NAMES[order.carrier] || order.carrier || 'Yurtiçi Kargo'

  return (
    <div className="card" style={{ padding: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
        <div>
          <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>Sipariş No</div>
          <div style={{ fontSize: 20, fontWeight: 800 }}>{order.orderNumber}</div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>Durum</div>
          <div style={{ fontWeight: 700, color: order.paymentStatus === 'paid' ? 'var(--success)' : order.paymentStatus === 'failed' ? 'var(--danger)' : 'var(--text)' }}>
            {PAYMENT_LABELS[order.paymentStatus] || order.paymentStatus}
          </div>
          <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>{FULFILLMENT_LABELS[order.fulfillmentStatus] || order.fulfillmentStatus}</div>
        </div>
      </div>

      {/* Kargo Takip Kutusu (Eğer Kargolandı veya Takip No varsa) */}
      {order.trackingNumber && (
        <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', padding: 14, borderRadius: 8, marginBottom: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <div>
              <div style={{ fontWeight: 700, color: '#166534', fontSize: 15 }}>🚚 Kargo Bilgisi</div>
              <div style={{ fontSize: 13, color: '#15803d', marginTop: 2 }}>
                Firma: <strong>{carrierName}</strong> · Takip No: <strong>{order.trackingNumber}</strong>
              </div>
            </div>
            {trackingUrl && (
              <a
                href={trackingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn sm"
                style={{ background: '#166534', color: '#fff', textDecoration: 'none' }}
              >
                🚚 Canlı Kargo Takibi Yap
              </a>
            )}
          </div>
        </div>
      )}

      <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 16 }}>
        <thead>
          <tr style={{ textAlign: 'left', fontSize: 13, color: 'var(--text-muted)' }}>
            <th style={{ paddingBottom: 8 }}>Ürün</th>
            <th style={{ paddingBottom: 8 }}>Adet</th>
            <th style={{ paddingBottom: 8, textAlign: 'right' }}>Tutar</th>
          </tr>
        </thead>
        <tbody>
          {order.items.map((item, i) => (
            <tr key={i} style={{ borderTop: '1px solid var(--border)' }}>
              <td style={{ padding: '8px 0' }}>
                {item.productName}
                {item.variantLabel && <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{item.variantLabel}</div>}
              </td>
              <td>{item.quantity}</td>
              <td style={{ textAlign: 'right' }}>{formatPrice(item.lineTotal)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, marginBottom: 4 }}>
          <span>Ara Toplam</span><span>{formatPrice(order.subtotal)}</span>
        </div>
        {order.discountAmount > 0 && (
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, marginBottom: 4, color: 'var(--success)' }}>
            <span>İndirim {order.couponCode ? `(${order.couponCode})` : ''}</span><span>-{formatPrice(order.discountAmount)}</span>
          </div>
        )}
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, marginBottom: 8 }}>
          <span>Kargo</span><span>{formatPrice(order.shippingFee)}</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: 18 }}>
          <span>Toplam</span><span>{formatPrice(order.total)}</span>
        </div>
      </div>

      <div style={{ marginTop: 16, paddingTop: 16, borderTop: '1px solid var(--border)', fontSize: 14, color: 'var(--text-muted)' }}>
        Teslimat Adresi: {order.shippingAddress}, {order.shippingDistrict} / {order.shippingCity}
      </div>
    </div>
  )
}
