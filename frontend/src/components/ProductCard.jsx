import { Link } from 'react-router-dom'
import ImgOrEmoji from './ImgOrEmoji'
import StarRating from './StarRating'
import useWishlist from '../hooks/useWishlist'
import useCustomerAuth from '../hooks/useCustomerAuth'

function formatPrice(n) {
  return '₺' + Number(n).toLocaleString('tr-TR')
}

export default function ProductCard({ product }) {
  const { user } = useCustomerAuth()
  const { has, toggle } = useWishlist()
  const primary = product.images?.find(i => i.isPrimary) || product.images?.[0]
  const { min, max } = product.priceRange || {}
  const priceLabel = min == null ? '—' : min === max ? formatPrice(min) : `${formatPrice(min)} – ${formatPrice(max)}`
  const outOfStock = (product.totalStock ?? 0) <= 0
  const isFav = has(product.id)
  const discounts = (product.variants || [])
    .filter(v => v.compareAtPrice && v.compareAtPrice > v.price)
    .map(v => Math.round((1 - v.price / v.compareAtPrice) * 100))
  const maxDiscount = discounts.length ? Math.max(...discounts) : 0

  const handleWishlistClick = (e) => {
    e.preventDefault()
    e.stopPropagation()
    toggle(product.id)
  }

  return (
    <Link to={`/urun/${product.slug}`} className="card interactive" style={{ overflow: 'hidden', display: 'block' }}>
      <div style={{ position: 'relative', aspectRatio: '1/1' }}>
        <ImgOrEmoji src={primary?.url} alt={product.name} style={{ width: '100%', height: '100%' }} />
        <div style={{ position: 'absolute', top: 8, left: 8, display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-start' }}>
          {product.isCampaign && <span className="badge brand">KAMPANYA</span>}
          {product.isNew && <span className="badge success">YENİ</span>}
        </div>
        <div style={{ position: 'absolute', top: 8, right: 8, display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-end' }}>
          {maxDiscount > 0 && <span className="badge sale">-%{maxDiscount}</span>}
          {outOfStock && <span className="badge danger">TÜKENDİ</span>}
        </div>
        {user && (
          <button
            onClick={handleWishlistClick}
            title={isFav ? 'Favorilerden kaldır' : 'Favorilere ekle'}
            style={{
              position: 'absolute', bottom: 8, right: 8, width: 32, height: 32, borderRadius: '50%',
              background: 'rgba(255,255,255,0.9)', border: 'none', fontSize: 16,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}
          >
            {isFav ? '❤️' : '🤍'}
          </button>
        )}
      </div>
      <div style={{ padding: 14 }}>
        {product.categoryName && <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>{product.categoryName}</div>}
        <div style={{ fontWeight: 600, marginBottom: 6 }}>{product.name}</div>
        {product.reviewCount > 0 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
            <StarRating value={product.avgRating} readOnly size={13} />
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>({product.reviewCount})</span>
          </div>
        )}
        <div style={{ fontWeight: 700, color: 'var(--brand)' }}>{priceLabel}</div>
      </div>
    </Link>
  )
}
