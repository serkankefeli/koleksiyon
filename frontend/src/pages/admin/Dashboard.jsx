import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, Banknote, CalendarDays, PackageCheck, ShoppingBag, WalletCards } from 'lucide-react'
import api from '../../api/axios'

const EMPTY_SUMMARY = {
  totalOrders: 0, paidOrders: 0, pendingOrders: 0,
  paidRevenue: 0, todayRevenue: 0, monthRevenue: 0,
  lowStockCount: 0, outOfStockCount: 0, lowStockVariants: [], recentOrders: [],
}

function formatPrice(value) {
  return `₺${Number(value || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function StatCard({ icon: Icon, label, value, color = 'var(--text)' }) {
  return (
    <div className="card" style={{ padding: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'flex-start' }}>
        <div>
          <div style={{ color: 'var(--text-muted)', fontSize: 13, marginBottom: 6 }}>{label}</div>
          <div style={{ fontSize: 26, fontWeight: 800, color }}>{value}</div>
        </div>
        <div style={{ padding: 9, borderRadius: 10, background: 'var(--brand-50)', color: 'var(--brand-600)' }}>
          <Icon size={20} />
        </div>
      </div>
    </div>
  )
}

export default function Dashboard() {
  const [summary, setSummary] = useState(EMPTY_SUMMARY)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    api.get('/orders/stats/summary')
      .then(r => setSummary(r.data))
      .catch(() => setError('Panel özeti yüklenemedi.'))
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <p>Panel yükleniyor...</p>

  return (
    <div>
      <h1 style={{ marginBottom: 24 }}>Panel</h1>
      {error && <div style={{ background: 'var(--danger-bg)', color: 'var(--danger)', padding: 12, borderRadius: 8, marginBottom: 20 }}>{error}</div>}

      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', marginBottom: 32 }}>
        <StatCard icon={Banknote} label="Bugünkü Ciro" value={formatPrice(summary.todayRevenue)} color="var(--success)" />
        <StatCard icon={CalendarDays} label="Bu Ayın Cirosu" value={formatPrice(summary.monthRevenue)} />
        <StatCard icon={WalletCards} label="Toplam Ödenen Ciro" value={formatPrice(summary.paidRevenue)} />
        <StatCard icon={ShoppingBag} label="Toplam Sipariş" value={summary.totalOrders} />
        <StatCard icon={PackageCheck} label="Ödenen Sipariş" value={summary.paidOrders} color="var(--success)" />
        <StatCard icon={AlertTriangle} label="Bekleyen Sipariş" value={summary.pendingOrders} color="var(--warning)" />
      </div>

      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', alignItems: 'start' }}>
        <section>
          <h2 style={{ marginBottom: 12 }}>Son Siparişler</h2>
          <div className="card">
            {summary.recentOrders.map(o => (
              <Link key={o.id} to="/admin/siparisler" style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: 14, borderBottom: '1px solid var(--border)' }}>
                <span><strong>{o.orderNumber}</strong><br /><small style={{ color: 'var(--text-muted)' }}>{o.customerName}</small></span>
                <span style={{ textAlign: 'right' }}>{formatPrice(o.total)}<br /><small className={`badge ${o.paymentStatus === 'paid' ? 'success' : 'warning'}`}>{o.paymentStatus}</small></span>
              </Link>
            ))}
            {summary.recentOrders.length === 0 && <div style={{ padding: 14, color: 'var(--text-muted)' }}>Henüz sipariş yok.</div>}
          </div>
        </section>

        <section>
          <h2 style={{ marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
            Düşük Stok
            <span className={`badge ${summary.outOfStockCount ? 'danger' : 'warning'}`}>{summary.lowStockCount}</span>
          </h2>
          <div className="card">
            {summary.lowStockVariants.map(variant => (
              <Link key={variant.id} to={`/admin/urunler/${variant.productId}`} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: 14, borderBottom: '1px solid var(--border)' }}>
                <span>
                  <strong>{variant.productName}</strong>
                  <br /><small style={{ color: 'var(--text-muted)' }}>{variant.variantLabel || variant.sku}</small>
                </span>
                <span className={`badge ${variant.stock <= 0 ? 'danger' : 'warning'}`}>
                  {variant.stock <= 0 ? 'Tükendi' : `${variant.stock} adet`}
                </span>
              </Link>
            ))}
            {summary.lowStockVariants.length === 0 && <div style={{ padding: 14, color: 'var(--success)' }}>Tüm aktif varyantların stoğu yeterli.</div>}
          </div>
        </section>
      </div>
    </div>
  )
}
