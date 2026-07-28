import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import api from '../api/axios'
import Seo from '../components/Seo'

function Content({ text }) {
  return String(text || '').split(/\n{2,}/).map((block, index) => {
    const value = block.trim()
    if (!value) return null
    if (value.startsWith('## ')) return <h2 key={index} style={{ margin: '28px 0 10px' }}>{value.slice(3)}</h2>
    if (value.startsWith('### ')) return <h3 key={index} style={{ margin: '22px 0 8px' }}>{value.slice(4)}</h3>
    return <p key={index} style={{ marginBottom: 16, whiteSpace: 'pre-wrap' }}>{value}</p>
  })
}

export default function BlogDetail() {
  const { slug } = useParams()
  const [post, setPost] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    setPost(null)
    api.get(`/blog/${slug}`).then(r => setPost(r.data)).catch(() => setError('Yazı bulunamadı.'))
  }, [slug])

  if (error) return <p>{error}</p>
  if (!post) return <p>Yükleniyor...</p>

  return (
    <article style={{ maxWidth: 760, margin: '0 auto' }}>
      <Seo
        title={post.title}
        description={post.content.replace(/\s+/g, ' ').slice(0, 160)}
        image={post.coverImage}
        type="article"
      />
      <Link to="/blog" style={{ color: 'var(--brand)' }}>← Blog</Link>
      <h1 style={{ margin: '16px 0 6px' }}>{post.title}</h1>
      <div style={{ color: 'var(--text-muted)', marginBottom: 20 }}>{new Date(post.updatedAt).toLocaleDateString('tr-TR')}</div>
      {post.coverImage && <img src={post.coverImage} alt="" style={{ width: '100%', borderRadius: 14, marginBottom: 24, maxHeight: 440, objectFit: 'cover' }} />}
      <div style={{ fontSize: 17, lineHeight: 1.75 }}><Content text={post.content} /></div>
    </article>
  )
}
