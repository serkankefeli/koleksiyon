import { useEffect, useState } from 'react'
import api from '../../api/axios'

const EMPTY = { id: '', title: '', slug: '', content: '', coverImage: '', published: false }

export default function AdminBlog() {
  const [posts, setPosts] = useState([])
  const [form, setForm] = useState(EMPTY)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const load = () => api.get('/blog/admin/all').then(r => setPosts(r.data)).catch(() => setError('Yazılar yüklenemedi.'))
  useEffect(() => { load() }, [])

  const edit = post => setForm({ ...post, coverImage: post.coverImage || '' })
  const update = key => e => setForm(prev => ({ ...prev, [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }))

  const save = async e => {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      if (form.id) await api.put(`/blog/admin/${form.id}`, form)
      else await api.post('/blog/admin', form)
      setForm(EMPTY)
      await load()
    } catch (err) {
      setError(err.response?.data?.message || 'Yazı kaydedilemedi.')
    } finally {
      setSaving(false)
    }
  }

  const remove = async post => {
    if (!window.confirm(`"${post.title}" yazısı silinsin mi?`)) return
    await api.delete(`/blog/admin/${post.id}`)
    if (form.id === post.id) setForm(EMPTY)
    load()
  }

  return (
    <div>
      <h1 style={{ marginBottom: 20 }}>Blog Yönetimi</h1>
      {error && <div style={{ color: 'var(--danger)', marginBottom: 12 }}>{error}</div>}
      <div className="grid" style={{ gridTemplateColumns: 'minmax(280px, 380px) 1fr', alignItems: 'start' }}>
        <div className="card">
          {posts.map(post => (
            <div key={post.id} style={{ padding: 14, borderBottom: '1px solid var(--border)', display: 'flex', gap: 8, alignItems: 'center' }}>
              <button onClick={() => edit(post)} style={{ flex: 1, textAlign: 'left', background: 'transparent' }}>
                <strong>{post.title}</strong>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{post.published ? 'Yayında' : 'Taslak'} · /{post.slug}</div>
              </button>
              <button className="btn danger sm" onClick={() => remove(post)}>Sil</button>
            </div>
          ))}
          {!posts.length && <div style={{ padding: 16, color: 'var(--text-muted)' }}>Henüz yazı yok.</div>}
        </div>

        <form onSubmit={save} className="card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h2>{form.id ? 'Yazıyı Düzenle' : 'Yeni Yazı'}</h2>
          <input className="input" required placeholder="Başlık" value={form.title} onChange={update('title')} />
          <input className="input" placeholder="Adres/slug — boşsa başlıktan oluşturulur" value={form.slug} onChange={update('slug')} />
          <input className="input" placeholder="Kapak görseli URL (opsiyonel)" value={form.coverImage} onChange={update('coverImage')} />
          <textarea className="input" required rows={16} placeholder={'İçerik\n\n## Ara başlık\n\nYeni paragraf'} value={form.content} onChange={update('content')} />
          <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <input type="checkbox" checked={form.published} onChange={update('published')} /> Yayınla
          </label>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn" disabled={saving}>{saving ? 'Kaydediliyor…' : 'Kaydet'}</button>
            {form.id && <button type="button" className="btn secondary" onClick={() => setForm(EMPTY)}>Yeni Yazı</button>}
          </div>
        </form>
      </div>
    </div>
  )
}
