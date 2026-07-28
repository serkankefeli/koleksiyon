import { NavLink, Navigate, Outlet } from 'react-router-dom'
import useCustomerAuth from '../hooks/useCustomerAuth'

const TABS = [
  { to: '/hesap', label: 'Profilim', end: true },
  { to: '/hesap/adreslerim', label: 'Adreslerim' },
  { to: '/hesap/siparislerim', label: 'Siparişlerim' },
  { to: '/hesap/favorilerim', label: 'Favorilerim' },
]

export default function AccountLayout() {
  const { user, loading, logout } = useCustomerAuth()

  if (loading) return <p>Yükleniyor...</p>
  if (!user) return <Navigate to="/hesap/giris" replace />

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <h1>Hesabım</h1>
        <button className="btn secondary" onClick={logout}>Çıkış Yap</button>
      </div>
      <div style={{ display: 'flex', gap: 8, borderBottom: '1px solid var(--border)', marginBottom: 24 }}>
        {TABS.map(tab => (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.end}
            style={({ isActive }) => ({
              padding: '10px 16px', fontWeight: 600,
              borderBottom: isActive ? '2px solid var(--brand)' : '2px solid transparent',
              color: isActive ? 'var(--brand)' : 'var(--text-muted)',
            })}
          >
            {tab.label}
          </NavLink>
        ))}
      </div>
      <Outlet />
    </div>
  )
}
