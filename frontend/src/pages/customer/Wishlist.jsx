import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../../api/axios'
import ProductCard from '../../components/ProductCard'

export default function Wishlist() {
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get('/customers/wishlist').then(r => setProducts(r.data)).catch(() => {}).finally(() => setLoading(false))
  }, [])

  if (loading) return <p>Yükleniyor...</p>

  if (!products.length) {
    return (
      <div style={{ textAlign: 'center', padding: '40px 0' }}>
        <p style={{ marginBottom: 16, color: 'var(--text-muted)' }}>Favori listeniz boş.</p>
        <Link to="/urunler" className="btn">Ürünlere Göz At</Link>
      </div>
    )
  }

  return (
    <div className="grid products">
      {products.map(p => <ProductCard key={p.id} product={p} />)}
    </div>
  )
}
