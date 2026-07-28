import { useEffect, useState, useMemo } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import api from '../api/axios'
import ImgOrEmoji from '../components/ImgOrEmoji'
import VariantPicker from '../components/VariantPicker'
import StarRating from '../components/StarRating'
import ReviewList from '../components/ReviewList'
import Seo from '../components/Seo'
import useCart from '../hooks/useCart'
import useWishlist from '../hooks/useWishlist'
import useCustomerAuth from '../hooks/useCustomerAuth'
import usePublicSettings from '../hooks/usePublicSettings'

function formatPrice(n) {
  return '₺' + Number(n).toLocaleString('tr-TR')
}

export default function ProductDetail() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const { addItem } = useCart()
  const { user } = useCustomerAuth()
  const { has, toggle } = useWishlist()
  const { whatsappNumber } = usePublicSettings()
  const [product, setProduct] = useState(null)
  const [variant, setVariant] = useState(null)
  const [qty, setQty] = useState(1)
  const [activeImage, setActiveImage] = useState(null)
  const [added, setAdded] = useState(false)
  const [stockEmail, setStockEmail] = useState('')
  const [stockMessage, setStockMessage] = useState('')
  const [stockSubmitting, setStockSubmitting] = useState(false)

  useEffect(() => {
    setProduct(null)
    api.get(`/catalog/products/${slug}`).then(r => setProduct(r.data)).catch(() => {})
  }, [slug])

  const galleryImages = useMemo(() => {
    if (!product) return []
    const variantImgs = variant ? product.images.filter(i => i.variantId === variant.id) : []
    const genericImgs = product.images.filter(i => !i.variantId)
    return variantImgs.length ? variantImgs : genericImgs.length ? genericImgs : product.images
  }, [product, variant])

  useEffect(() => {
    setActiveImage(galleryImages[0] || null)
  }, [galleryImages])

  useEffect(() => {
    if (user?.email) setStockEmail(user.email)
  }, [user])

  useEffect(() => {
    setStockMessage('')
  }, [variant?.id])

  if (!product) return <p>Yükleniyor...</p>

  const handleAdd = () => {
    if (!variant) return
    addItem({
      variantId: variant.id, productSlug: product.slug, productName: product.name,
      variantLabel: Object.values(variant.attributeValues || {}).join(' / '),
      price: variant.price, image: galleryImages[0]?.url, maxStock: variant.stock,
    }, qty)
    setAdded(true)
    setTimeout(() => setAdded(false), 2000)
  }

  const handleStockNotification = async (e) => {
    e.preventDefault()
    if (!variant) return
    setStockSubmitting(true)
    setStockMessage('')
    try {
      const { data } = await api.post('/stock-notifications', { variantId: variant.id, email: stockEmail })
      setStockMessage(data.message)
    } catch (err) {
      setStockMessage(err.response?.data?.message || 'Bildirim kaydı oluşturulamadı.')
    } finally {
      setStockSubmitting(false)
    }
  }

  return (
    <div>
    <Seo
      title={product.name}
      description={product.description || `${product.name} — koleksiyon.me'de keşfedin.`}
      image={galleryImages[0]?.url ? `${window.location.origin}${galleryImages[0].url}` : undefined}
      type="product"
    />
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 40 }}>
      <div>
        <div className="card" style={{ aspectRatio: '1/1', overflow: 'hidden', marginBottom: 12 }}>
          <ImgOrEmoji src={activeImage?.url} alt={product.name} style={{ width: '100%', height: '100%' }} />
        </div>
        {galleryImages.length > 1 && (
          <div style={{ display: 'flex', gap: 8 }}>
            {galleryImages.map(img => (
              <button
                key={img.id}
                onClick={() => setActiveImage(img)}
                className="card"
                style={{ width: 64, height: 64, overflow: 'hidden', padding: 0, border: activeImage?.id === img.id ? '2px solid var(--brand)' : undefined }}
              >
                <ImgOrEmoji src={img.url} style={{ width: '100%', height: '100%' }} />
              </button>
            ))}
          </div>
        )}
      </div>

      <div>
        {product.categoryName && <div style={{ color: 'var(--text-muted)', marginBottom: 8 }}>{product.categoryName}</div>}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
          <h1 style={{ fontSize: 26, margin: 0 }}>{product.name}</h1>
          {user && (
            <button onClick={() => toggle(product.id)} title={has(product.id) ? 'Favorilerden kaldır' : 'Favorilere ekle'} style={{ background: 'transparent', fontSize: 22 }}>
              {has(product.id) ? '❤️' : '🤍'}
            </button>
          )}
        </div>
        {product.reviewCount > 0 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <StarRating value={product.avgRating} readOnly />
            <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>{product.avgRating} ({product.reviewCount} değerlendirme)</span>
          </div>
        )}
        <div style={{ fontSize: 24, fontWeight: 800, color: 'var(--brand)', marginBottom: 16 }}>
          {variant ? formatPrice(variant.price) : '—'}
          {variant?.compareAtPrice && (
            <span style={{ fontSize: 15, color: 'var(--text-muted)', textDecoration: 'line-through', marginLeft: 10, fontWeight: 400 }}>
              {formatPrice(variant.compareAtPrice)}
            </span>
          )}
        </div>

        {product.description && <p style={{ color: 'var(--text-muted)', marginBottom: 20 }}>{product.description}</p>}

        <div style={{ marginBottom: 20 }}>
          <VariantPicker attributes={product.attributes} variants={product.variants} onChange={setVariant} />
        </div>

        {variant && (
          <div style={{ marginBottom: 16, fontSize: 14, color: variant.stock > 0 ? 'var(--success)' : 'var(--danger)' }}>
            {variant.stock > 0 ? `Stokta ${variant.stock} adet` : 'Stokta yok'}
          </div>
        )}

        {variant && variant.stock <= 0 && (
          <form onSubmit={handleStockNotification} className="card" style={{ padding: 14, marginBottom: 16 }}>
            <strong>Stoğa girince haber ver</strong>
            <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
              <input
                className="input"
                type="email"
                required
                placeholder="E-posta adresiniz"
                value={stockEmail}
                onChange={e => setStockEmail(e.target.value)}
                style={{ flex: 1, minWidth: 220 }}
              />
              <button className="btn secondary sm" disabled={stockSubmitting}>
                {stockSubmitting ? 'Kaydediliyor…' : 'Haber Ver'}
              </button>
            </div>
            {stockMessage && <div style={{ marginTop: 8, color: 'var(--text-muted)' }}>{stockMessage}</div>}
          </form>
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', border: '1px solid var(--border)', borderRadius: 8 }}>
            <button onClick={() => setQty(q => Math.max(1, q - 1))} style={{ padding: '8px 14px', background: 'transparent' }}>-</button>
            <span style={{ padding: '0 12px', minWidth: 24, textAlign: 'center' }}>{qty}</span>
            <button onClick={() => setQty(q => Math.min(variant?.stock ?? 99, q + 1))} style={{ padding: '8px 14px', background: 'transparent' }}>+</button>
          </div>
          <button className="btn" disabled={!variant || variant.stock <= 0} onClick={handleAdd} style={{ flex: 1 }}>
            {added ? 'Sepete Eklendi ✓' : 'Sepete Ekle'}
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <button className="btn secondary" onClick={() => navigate('/sepet')}>Sepete Git</button>

          {whatsappNumber && (
            <a
              href={`https://wa.me/${whatsappNumber.replace(/\D/g, '')}?text=${encodeURIComponent(
                `Merhaba, "${product.name}" ürünü hakkında detaylı bilgi almak ve sipariş vermek istiyorum:\n${window.location.href}`
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn"
              style={{
                background: '#25D366',
                color: '#fff',
                borderColor: '#25D366',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                textDecoration: 'none'
              }}
            >
              💬 WhatsApp ile Ustaya Sor / Sipariş Et
            </a>
          )}
        </div>
      </div>
    </div>
    <ReviewList productId={product.id} />
    </div>
  )
}
