import { NavLink, Navigate, Outlet } from 'react-router-dom'
import useAdminAuth from '../hooks/useAdminAuth'

const NAV = [
  { to: '/admin', label: 'Panel', end: true },
  { to: '/admin/urunler', label: 'Ürünler' },
  { to: '/admin/pazar-yeri', label: 'Pazar Yeri' },
  { to: '/admin/kategoriler', label: 'Kategoriler' },
  { to: '/admin/siparisler', label: 'Siparişler' },
  { to: '/admin/iade-talepleri', label: 'İade Talepleri' },
  { to: '/admin/stok-bildirimleri', label: 'Stok Bildirimleri' },
  { to: '/admin/kuponlar', label: 'Kuponlar' },
  { to: '/admin/yorumlar', label: 'Yorumlar' },
  { to: '/admin/blog', label: 'Blog' },
  { to: '/admin/sozlesmeler', label: 'Sözleşmeler' },
  { to: '/admin/ayarlar', label: 'Ayarlar' },
]

export default function AdminLayout() {
  const { user, loading, logout } = useAdminAuth()

  if (loading) return <p style={{ padding: 40 }}>Yükleniyor...</p>
  if (!user) return <Navigate to="/admin/login" replace />

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '220px 1fr', minHeight: '100vh' }}>
      <aside style={{ background: 'var(--gray-900)', color: '#fff', padding: 'var(--space-4)' }}>
        <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 'var(--text-lg)', marginBottom: 'var(--space-6)' }}>📿 koleksiyon.me</div>
        <nav style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {NAV.map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `admin-nav-link${isActive ? ' active' : ''}`}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
        <button onClick={logout} style={{ marginTop: 'var(--space-8)', color: '#fca5a5', background: 'transparent' }}>Çıkış Yap</button>
      </aside>
      <main style={{ padding: 'var(--space-8)', overflow: 'auto', background: 'var(--bg)' }}>
        <Outlet />
      </main>
    </div>
  )
}
