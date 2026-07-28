import { useEffect, useState } from 'react'
import api from '../../api/axios'
import buildTree from '../../utils/buildTree'

export default function Categories() {
  const [categories, setCategories] = useState([])
  const [name, setName] = useState('')
  const [parentId, setParentId] = useState('')
  const [error, setError] = useState('')

  const load = () => api.get('/categories').then(r => setCategories(r.data)).catch(() => {})
  useEffect(() => { load() }, [])

  const handleAdd = async (e) => {
    e.preventDefault()
    setError('')
    try {
      await api.post('/categories', { name, parentId: parentId || null })
      setName(''); setParentId('')
      load()
    } catch (err) {
      setError(err.response?.data?.message || 'Kategori eklenemedi.')
    }
  }

  const handleDelete = async (id) => {
    if (!confirm('Bu kategoriyi silmek istediğinize emin misiniz?')) return
    try {
      await api.delete(`/categories/${id}`)
      load()
    } catch (err) {
      if (err.response?.data?.canForce && confirm(err.response.data.message + ' Yine de silinsin mi?')) {
        await api.delete(`/categories/${id}?force=true`)
        load()
      } else {
        alert(err.response?.data?.message || 'Silinemedi.')
      }
    }
  }

  const renderNode = (node, depth = 0) => (
    <div key={node.id}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 14px', paddingLeft: 14 + depth * 20, borderBottom: '1px solid var(--border)' }}>
        <span>{node.name}</span>
        <button onClick={() => handleDelete(node.id)} style={{ color: 'var(--danger)', background: 'transparent', fontSize: 13 }}>Sil</button>
      </div>
      {node.children?.map(c => renderNode(c, depth + 1))}
    </div>
  )

  return (
    <div>
      <h1 style={{ marginBottom: 24 }}>Kategoriler</h1>
      <form onSubmit={handleAdd} className="card" style={{ padding: 20, display: 'flex', gap: 12, marginBottom: 24 }}>
        <input className="input" placeholder="Kategori adı" required value={name} onChange={e => setName(e.target.value)} />
        <select className="input" style={{ width: 240 }} value={parentId} onChange={e => setParentId(e.target.value)}>
          <option value="">Üst kategori yok (Ana kategori)</option>
          {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <button className="btn" type="submit">Ekle</button>
      </form>
      {error && <p style={{ color: 'var(--danger)', marginBottom: 12 }}>{error}</p>}

      <div className="card">
        {buildTree(categories).map(node => renderNode(node))}
        {categories.length === 0 && <div style={{ padding: 14, color: 'var(--text-muted)' }}>Henüz kategori yok.</div>}
      </div>
    </div>
  )
}
