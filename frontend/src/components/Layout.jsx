import { Link, Outlet } from 'react-router-dom'
import { ShoppingBag, Heart, User, Search, MessageCircle } from 'lucide-react'
import useCart from '../hooks/useCart'
import useCustomerAuth from '../hooks/useCustomerAuth'
import useWishlist from '../hooks/useWishlist'
import usePublicSettings from '../hooks/usePublicSettings'

const FOOTER_LINKS = [
  { to: '/blog', label: 'Blog' },
  { to: '/hakkimizda', label: 'Hakkımızda' },
  { to: '/iletisim', label: 'İletişim' },
  { to: '/gizlilik-politikasi', label: 'Gizlilik Politikası' },
  { to: '/mesafeli-satis-sozlesmesi', label: 'Mesafeli Satış Sözleşmesi' },
  { to: '/kvkk-aydinlatma-metni', label: 'KVKK Aydınlatma Metni' },
  { to: '/iade-ve-teslimat', label: 'İade ve Teslimat' },
]

export default function Layout() {
  const { itemCount } = useCart()
  const { user } = useCustomerAuth()
  const { count: wishlistCount } = useWishlist()
  const { navbarColor, whatsappNumber, siteLogo, companyName } = usePublicSettings()

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <header style={{ background: navbarColor || 'var(--brand-700)', color: '#fff' }}>
        <div className="container" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 64 }}>
          <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: 8, fontFamily: 'var(--font-display)', fontSize: 'var(--text-xl)', fontWeight: 700 }}>
            {siteLogo ? (
              <img src={siteLogo} alt={companyName || 'koleksiyon.me'} style={{ maxHeight: 42, maxWidth: 180, objectFit: 'contain' }} />
            ) : (
              <>📿 {companyName || 'koleksiyon.me'}</>
            )}
          </Link>
          <nav style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-6)' }}>
            <Link to="/urunler">Ürünler</Link>
            <Link to="/blog">Blog</Link>
            <Link to="/siparis-sorgula" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Search size={16} /> Siparişimi Bul
            </Link>
            <Link to={user ? '/hesap' : '/hesap/giris'} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <User size={18} /> {user ? user.name.split(' ')[0] : 'Giriş Yap'}
            </Link>
            {user && (
              <Link to="/hesap/favorilerim" style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 6 }}>
                <Heart size={18} />
                {wishlistCount > 0 && <span className="nav-badge">{wishlistCount}</span>}
              </Link>
            )}
            <Link to="/sepet" style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
              <ShoppingBag size={18} /> Sepet
              {itemCount > 0 && <span className="nav-badge">{itemCount}</span>}
            </Link>
          </nav>
        </div>
      </header>

      <main style={{ flex: 1, padding: 'var(--space-8) 0' }}>
        <div className="container">
          <Outlet />
        </div>
      </main>

      <footer style={{ borderTop: '1px solid var(--border)', padding: 'var(--space-6) 0', color: 'var(--text-muted)', fontSize: 'var(--text-sm)' }}>
        <div className="container">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-4)', marginBottom: 'var(--space-4)' }}>
            {FOOTER_LINKS.map(l => <Link key={l.to} to={l.to} style={{ color: 'var(--text-muted)' }}>{l.label}</Link>)}
          </div>
          © {new Date().getFullYear()} koleksiyon.me — Tüm hakları saklıdır.
        </div>
      </footer>

      {whatsappNumber && (
        <a
          href={`https://wa.me/${whatsappNumber.replace(/\D/g, '')}?text=${encodeURIComponent('Merhaba, bir sorum var.')}`}
          target="_blank"
          rel="noopener noreferrer"
          title="WhatsApp'tan yazın"
          style={{
            position: 'fixed', bottom: 24, right: 24, width: 56, height: 56, borderRadius: '50%',
            background: '#25D366', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: 'var(--shadow-lg)', zIndex: 50,
          }}
        >
          <MessageCircle size={28} fill="#fff" />
        </a>
      )}
    </div>
  )
}
