import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../api/axios'
import Seo from '../components/Seo'

export default function Blog() {
  const [posts, setPosts] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get('/blog').then(r => setPosts(r.data)).catch(() => {}).finally(() => setLoading(false))
  }, [])

  return (
    <div>
      <Seo title="Blog" description="Tesbih, doğal taşlar, bakım ve koleksiyon kültürü hakkında yazılar." />
      <h1 style={{ marginBottom: 6 }}>Blog</h1>
      <p style={{ color: 'var(--text-muted)', marginBottom: 24 }}>Doğal taşlar, tesbih bakımı ve koleksiyon dünyasından notlar.</p>
      {loading ? <p>Yükleniyor...</p> : (
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))' }}>
          {posts.map(post => (
            <article key={post.id} className="card" style={{ overflow: 'hidden' }}>
              {post.coverImage && <img src={post.coverImage} alt="" style={{ width: '100%', aspectRatio: '16/9', objectFit: 'cover' }} />}
              <div style={{ padding: 18 }}>
                <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>{new Date(post.updatedAt).toLocaleDateString('tr-TR')}</div>
                <h2 style={{ fontSize: 21, margin: '6px 0 10px' }}>{post.title}</h2>
                <p style={{ color: 'var(--text-muted)', marginBottom: 14 }}>{post.excerpt}{post.excerpt.length >= 220 ? '…' : ''}</p>
                <Link to={`/blog/${post.slug}`} style={{ color: 'var(--brand)', fontWeight: 700 }}>Devamını oku →</Link>
              </div>
            </article>
          ))}
          {!posts.length && <p style={{ color: 'var(--text-muted)' }}>Henüz yayınlanmış yazı yok.</p>}
        </div>
      )}
    </div>
  )
}
