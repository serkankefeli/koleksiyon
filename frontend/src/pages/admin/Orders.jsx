import { useEffect, useState } from 'react'
import api from '../../api/axios'
import usePublicSettings from '../../hooks/usePublicSettings'

const PAYMENT_LABELS = { pending: 'Bekliyor', paid: 'Ödendi', failed: 'Başarısız', expired: 'Süresi Doldu', refunded: 'İade' }
const FULFILLMENT_OPTIONS = ['processing', 'shipped', 'delivered', 'cancelled']
const FULFILLMENT_LABELS = { processing: 'Hazırlanıyor', shipped: 'Kargoda', delivered: 'Teslim Edildi', cancelled: 'İptal' }

const CARRIER_NAMES = {
  yurtici: 'Yurtiçi Kargo',
  aras: 'Aras Kargo',
  mng: 'MNG Kargo',
  surat: 'Sürat Kargo',
  ptt: 'PTT Kargo'
}

const escapePrintHtml = (value) => String(value ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;')

export default function Orders() {
  const { defaultCarrier } = usePublicSettings()
  const [orders, setOrders] = useState([])
  const [expanded, setExpanded] = useState(null)
  const [detail, setDetail] = useState(null)
  const [paymentStatus, setPaymentStatus] = useState('')
  const [search, setSearch] = useState('')
  const [carrierInput, setCarrierInput] = useState('yurtici')
  const [trackingInput, setTrackingInput] = useState('')
  const [savingCargo, setSavingCargo] = useState(false)
  const [refunding, setRefunding] = useState('')
  const [refundError, setRefundError] = useState('')
  const [restockOnRefund, setRestockOnRefund] = useState(true)

  const load = () => api.get('/orders', { params: { paymentStatus: paymentStatus || undefined, search: search || undefined, pageSize: 50 } })
    .then(r => setOrders(r.data.orders)).catch(() => {})

  useEffect(() => { load() }, [paymentStatus])

  const toggleExpand = async (order) => {
    if (expanded === order.id) { setExpanded(null); return }
    setExpanded(order.id)
    const { data } = await api.get(`/orders/${order.id}`)
    setDetail(data)
    setCarrierInput(data.carrier || defaultCarrier || 'yurtici')
    setTrackingInput(data.trackingNumber || '')
    setRefundError('')
  }

  const updateStatus = async (orderId, fulfillmentStatus) => {
    await api.put(`/orders/${orderId}`, { fulfillmentStatus })
    load()
    if (expanded === orderId) { const { data } = await api.get(`/orders/${orderId}`); setDetail(data) }
  }

  const handleGenerateTracking = async (orderNumber) => {
    try {
      const { data } = await api.post('/shipping/generate-tracking', { carrierId: carrierInput, orderNumber })
      setTrackingInput(data.trackingNumber)
    } catch (err) {
      console.error(err)
    }
  }

  const handleSaveCargo = async (orderId) => {
    setSavingCargo(true)
    try {
      await api.put(`/orders/${orderId}`, {
        carrier: carrierInput,
        trackingNumber: trackingInput,
        fulfillmentStatus: trackingInput ? 'shipped' : detail?.fulfillmentStatus
      })
      await load()
      const { data } = await api.get(`/orders/${orderId}`)
      setDetail(data)
    } catch (err) {
      console.error(err)
    } finally {
      setSavingCargo(false)
    }
  }

  const handleRefund = async (operation) => {
    const label = operation === 'cancel' ? 'aynı gün iptal' : 'tam iade'
    if (!window.confirm(`${detail.orderNumber} için ${label} işlemi başlatılacak. Bu işlem gerçek para hareketi oluşturabilir. Devam edilsin mi?`)) return

    setRefunding(operation)
    setRefundError('')
    try {
      await api.post(`/orders/${detail.id}/refund`, {
        operation,
        restock: restockOnRefund,
        reason: 'buyer_request',
        description: `Admin panelinden ${label}`,
      })
      await load()
      const { data } = await api.get(`/orders/${detail.id}`)
      setDetail(data)
    } catch (err) {
      setRefundError(err.response?.data?.message || 'İptal/iade işlemi tamamlanamadı.')
      const { data } = await api.get(`/orders/${detail.id}`).catch(() => ({ data: detail }))
      setDetail(data)
    } finally {
      setRefunding('')
    }
  }

  const handleManualReconciliation = async () => {
    const reference = window.prompt('İyzico panelinde tam iadeyi doğruladığınız referans veya kısa açıklamayı girin:')
    if (!reference?.trim()) return
    if (!window.confirm('İyzico panelinde sipariş tutarının tamamının iade edildiğini onaylıyor musunuz?')) return

    setRefunding('reconcile')
    setRefundError('')
    try {
      await api.post(`/orders/${detail.id}/refund/reconcile`, {
        confirmed: true,
        reference: reference.trim(),
        restock: restockOnRefund,
      })
      await load()
      const { data } = await api.get(`/orders/${detail.id}`)
      setDetail(data)
    } catch (err) {
      setRefundError(err.response?.data?.message || 'Manuel mutabakat tamamlanamadı.')
    } finally {
      setRefunding('')
    }
  }

  return (
    <div>
      <h1 style={{ marginBottom: 24 }}>Siparişler</h1>
      <div style={{ display: 'flex', gap: 12, marginBottom: 20 }}>
        <input className="input" placeholder="Sipariş no / e-posta / isim ara..." value={search}
          onKeyDown={e => { if (e.key === 'Enter') load() }} onChange={e => setSearch(e.target.value)} style={{ maxWidth: 320 }} />
        <select className="input" style={{ width: 200 }} value={paymentStatus} onChange={e => setPaymentStatus(e.target.value)}>
          <option value="">Tüm ödeme durumları</option>
          {Object.entries(PAYMENT_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>

      <div className="card">
        {orders.map(o => (
          <div key={o.id} style={{ borderBottom: '1px solid var(--border)' }}>
            <div onClick={() => toggleExpand(o)} style={{ display: 'flex', alignItems: 'center', gap: 16, padding: 14, cursor: 'pointer' }}>
              <div style={{ width: 100, fontWeight: 700 }}>{o.orderNumber}</div>
              <div style={{ flex: 1 }}>{o.customerName} · {o.customerEmail}</div>
              <div style={{ width: 100 }}>₺{Number(o.total).toLocaleString('tr-TR')}</div>
              <div style={{ width: 100, color: o.paymentStatus === 'paid' ? 'var(--success)' : o.paymentStatus === 'failed' ? 'var(--danger)' : 'var(--text)' }}>
                {PAYMENT_LABELS[o.paymentStatus]}
              </div>
              <select value={o.fulfillmentStatus} onClick={e => e.stopPropagation()} onChange={e => updateStatus(o.id, e.target.value)} className="input" style={{ width: 140 }}>
                {FULFILLMENT_OPTIONS.map(s => (
                  <option key={s} value={s} disabled={s === 'cancelled' && o.paymentStatus === 'paid'}>
                    {FULFILLMENT_LABELS[s]}
                  </option>
                ))}
              </select>
            </div>
            {expanded === o.id && detail && (
              <div style={{ padding: '0 14px 14px 130px', fontSize: 14, color: 'var(--text-muted)' }}>
                <div style={{ marginBottom: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <div><strong>Adres:</strong> {detail.shippingAddress}, {detail.shippingDistrict} / {detail.shippingCity}</div>
                    <div><strong>Telefon:</strong> {detail.customerPhone}</div>
                  </div>
                  <button
                    className="btn ghost sm"
                    onClick={(e) => {
                      e.stopPropagation()
                      const printWin = window.open('', '_blank', 'width=600,height=700')
                      printWin.document.write(`
                        <html>
                          <head>
                            <title>Kargo Etiketi - ${escapePrintHtml(detail.orderNumber)}</title>
                            <style>
                              body { font-family: sans-serif; padding: 20px; line-height: 1.5; color: #111; }
                              .header { border-bottom: 2px solid #000; padding-bottom: 10px; margin-bottom: 15px; }
                              .title { font-size: 20px; font-weight: bold; }
                              .box { border: 1px solid #ccc; padding: 12px; border-radius: 6px; margin-bottom: 15px; }
                              table { width: 100%; border-collapse: collapse; margin-top: 10px; }
                              th, td { border: 1px solid #ddd; padding: 8px; text-align: left; font-size: 13px; }
                              th { background: #f4f4f4; }
                            </style>
                          </head>
                          <body>
                            <div class="header">
                              <div class="title">📿 koleksiyon.me - Kargo Etiketi</div>
                              <div>Sipariş No: <strong>${escapePrintHtml(detail.orderNumber)}</strong></div>
                              <div>Tarih: ${new Date(detail.createdAt).toLocaleDateString('tr-TR')}</div>
                            </div>
                            <div class="box">
                              <strong>ALICI BİLGİLERİ:</strong><br/>
                              Ad Soyad: <strong>${escapePrintHtml(detail.customerName)}</strong><br/>
                              Telefon: <strong>${escapePrintHtml(detail.customerPhone)}</strong><br/>
                              E-posta: ${escapePrintHtml(detail.customerEmail)}<br/>
                              Adres: ${escapePrintHtml(detail.shippingAddress)}<br/>
                              Şehir / İlçe: ${escapePrintHtml(detail.shippingDistrict)} / ${escapePrintHtml(detail.shippingCity)}
                            </div>
                            <div class="box">
                              <strong>KARGO FİRMASI & TAKİP NO:</strong><br/>
                              Firma: <strong>${escapePrintHtml(CARRIER_NAMES[detail.carrier] || detail.carrier || 'Yurtiçi Kargo')}</strong><br/>
                              Takip No: <strong>${escapePrintHtml(detail.trackingNumber || 'Henüz Girilmedi')}</strong>
                            </div>
                            <div class="box">
                              <strong>SİPARİŞ İÇERİĞİ:</strong>
                              <table>
                                <thead>
                                  <tr><th>Ürün / Nitelik</th><th>Adet</th><th>Tutar</th></tr>
                                </thead>
                                <tbody>
                                  ${detail.items?.map(i => `
                                    <tr>
                                      <td>${escapePrintHtml(i.productName)} (${escapePrintHtml(i.variantLabel || '-')})</td>
                                      <td>${i.quantity}</td>
                                      <td>₺${Number(i.lineTotal).toLocaleString('tr-TR')}</td>
                                    </tr>
                                  `).join('')}
                                </tbody>
                              </table>
                              <div style="margin-top: 10px; text-align: right;">
                                <strong>Toplam Tutar: ₺${Number(detail.total).toLocaleString('tr-TR')}</strong>
                              </div>
                            </div>
                            ${detail.note ? `<div class="box"><strong>Müşteri Notu:</strong> ${escapePrintHtml(detail.note)}</div>` : ''}
                            <script>window.onload = function() { window.print(); window.close(); }</script>
                          </body>
                        </html>
                      `)
                      printWin.document.close()
                    }}
                  >
                    🖨️ Kargo Fişi / Etiket Yazdır
                  </button>
                </div>

                {detail.paymentStatus === 'paid' && (
                  <div style={{ background: 'var(--warning-bg)', padding: 12, borderRadius: 8, border: '1px solid #f6c66b', marginBottom: 12 }}>
                    <div style={{ fontWeight: 700, color: 'var(--text)', marginBottom: 6 }}>Ödeme İptali / İadesi</div>
                    <p style={{ marginBottom: 10 }}>
                      Aynı gün için önce iptali deneyin. Sonraki günlerde tek kalemli sipariş için tam iade kullanın.
                    </p>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, color: 'var(--text)' }}>
                      <input type="checkbox" checked={restockOnRefund} onChange={e => setRestockOnRefund(e.target.checked)} />
                      Ürünleri tamamlanınca stoğa geri ekle
                    </label>
                    {refundError && <div style={{ color: 'var(--danger)', marginBottom: 10 }}>{refundError}</div>}
                    {detail.refundStatus === 'manual_review' && (
                      <>
                        <div style={{ color: 'var(--danger)', marginBottom: 10 }}>
                          Sonuç belirsiz: iyzico panelinden ödeme durumunu kontrol etmeden işlemi tekrarlamayın.
                        </div>
                        <button className="btn danger sm" disabled={!!refunding} onClick={handleManualReconciliation}>
                          {refunding === 'reconcile' ? 'Kaydediliyor…' : 'Panelde Tam İade Doğrulandı'}
                        </button>
                      </>
                    )}
                    {detail.refundStatus !== 'manual_review' && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <button className="btn danger sm" disabled={!!refunding || detail.refundStatus === 'manual_review'} onClick={() => handleRefund('cancel')}>
                        {refunding === 'cancel' ? 'İptal ediliyor…' : 'Aynı Gün İptal'}
                      </button>
                      <button
                        className="btn secondary sm"
                        disabled={!!refunding || detail.refundStatus === 'manual_review'}
                        onClick={() => handleRefund('refund')}
                      >
                        {refunding === 'refund' ? 'İade ediliyor…' : 'Tam İade'}
                      </button>
                    </div>}
                  </div>
                )}

                {detail.paymentStatus === 'refunded' && (
                  <div style={{ background: 'var(--success-bg)', color: 'var(--success)', padding: 12, borderRadius: 8, marginBottom: 12 }}>
                    İade tamamlandı: ₺{Number(detail.refundAmount || detail.total).toLocaleString('tr-TR')}
                    {detail.refundReference && <> · Referans: {detail.refundReference}</>}
                    {detail.inventoryRestockedAt ? ' · Stok geri eklendi' : ' · Stok değiştirilmedi'}
                  </div>
                )}

                {/* Kargo Takip Yönetim Alanı */}
                <div style={{ background: '#f8fafc', padding: 12, borderRadius: 8, border: '1px solid var(--border)', marginBottom: 12 }}>
                  <div style={{ fontWeight: 600, color: 'var(--text)', marginBottom: 8 }}>🚚 Kargo ve Takip Numarası Yönetimi</div>
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                    <select
                      className="input"
                      style={{ width: 160 }}
                      value={carrierInput}
                      onChange={e => setCarrierInput(e.target.value)}
                    >
                      <option value="yurtici">Yurtiçi Kargo</option>
                      <option value="aras">Aras Kargo</option>
                      <option value="mng">MNG Kargo</option>
                      <option value="surat">Sürat Kargo</option>
                      <option value="ptt">PTT Kargo</option>
                    </select>

                    <input
                      className="input"
                      placeholder="Kargo Takip No (örn. YK-1000-883492)"
                      style={{ flex: 1, minWidth: 200 }}
                      value={trackingInput}
                      onChange={e => setTrackingInput(e.target.value)}
                    />

                    <button
                      type="button"
                      className="btn ghost sm"
                      onClick={() => handleGenerateTracking(detail.orderNumber)}
                    >
                      ⚡ Kod Üret
                    </button>

                    <button
                      type="button"
                      className="btn sm"
                      disabled={savingCargo}
                      onClick={() => handleSaveCargo(detail.id)}
                    >
                      {savingCargo ? '...' : 'Kaydet'}
                    </button>
                  </div>
                </div>

                {detail.items?.map(i => (
                  <div key={i.id} style={{ display: 'flex', justifyContent: 'space-between', maxWidth: 500 }}>
                    <span>{i.productName} {i.variantLabel} × {i.quantity}</span>
                    <span>₺{Number(i.lineTotal).toLocaleString('tr-TR')}</span>
                  </div>
                ))}
                {detail.note && <div style={{ marginTop: 8 }}>Not: {detail.note}</div>}
              </div>
            )}
          </div>
        ))}
        {orders.length === 0 && <div style={{ padding: 14, color: 'var(--text-muted)' }}>Sipariş bulunamadı.</div>}
      </div>
    </div>
  )
}
