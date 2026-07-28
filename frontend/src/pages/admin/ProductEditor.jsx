import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import api from '../../api/axios'
import ImgOrEmoji from '../../components/ImgOrEmoji'

function slugifyKey(label) {
  return label
    .toLowerCase()
    .replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u')
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9_]/g, '')
}

const emptyVariant = () => ({ sku: '', attributeValues: {}, price: '', compareAtPrice: '', stock: 0 })

export default function ProductEditor() {
  const { id } = useParams()
  const isEdit = id !== undefined
  const navigate = useNavigate()

  const [categories, setCategories] = useState([])
  const [form, setForm] = useState({ name: '', categoryId: '', description: '', featured: false, isNew: false, isCampaign: false, active: true })
  const [attributes, setAttributes] = useState([])
  const [variants, setVariants] = useState([emptyVariant()])
  const [images, setImages] = useState([])
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [newAttrLabel, setNewAttrLabel] = useState('')
  const [newVariantTarget, setNewVariantTarget] = useState('')
  const [pendingFiles, setPendingFiles] = useState(null)

  useEffect(() => { api.get('/categories').then(r => setCategories(r.data)).catch(() => {}) }, [])

  const reload = () => {
    if (!isEdit) return
    api.get(`/products/${id}`).then(r => {
      const p = r.data
      setForm({ name: p.name, categoryId: p.categoryId || '', description: p.description || '', featured: p.featured, isNew: p.isNew, isCampaign: p.isCampaign, active: p.active })
      setAttributes(p.attributes || [])
      setVariants(p.variants.length ? p.variants.map(v => ({ ...v, compareAtPrice: v.compareAtPrice ?? '' })) : [emptyVariant()])
      setImages(p.images || [])
    }).catch(() => setError('Ürün yüklenemedi.'))
  }
  useEffect(() => { reload() }, [id])

  const addAttribute = () => {
    if (!newAttrLabel.trim()) return
    const key = slugifyKey(newAttrLabel)
    if (!key || attributes.some(a => a.key === key)) return
    setAttributes(prev => [...prev, { key, label: newAttrLabel.trim() }])
    setNewAttrLabel('')
  }
  const removeAttribute = (key) => {
    setAttributes(prev => prev.filter(a => a.key !== key))
    setVariants(prev => prev.map(v => {
      const { [key]: _, ...rest } = v.attributeValues
      return { ...v, attributeValues: rest }
    }))
  }

  const updateVariantField = (idx, field, value) => {
    setVariants(prev => prev.map((v, i) => i === idx ? { ...v, [field]: value } : v))
  }
  const updateVariantAttr = (idx, key, value) => {
    setVariants(prev => prev.map((v, i) => i === idx ? { ...v, attributeValues: { ...v.attributeValues, [key]: value } } : v))
  }
  const addVariantRow = () => setVariants(prev => [...prev, emptyVariant()])
  const removeVariantRow = async (idx) => {
    const v = variants[idx]
    if (isEdit && v.id) {
      if (variants.length <= 1) { alert('Bir ürünün en az bir varyantı olmalıdır.'); return }
      if (!confirm('Bu varyantı silmek istediğinize emin misiniz?')) return
      await api.delete(`/products/${id}/variants/${v.id}`).catch(err => alert(err.response?.data?.message));
      reload()
    } else {
      setVariants(prev => prev.filter((_, i) => i !== idx))
    }
  }
  const saveVariantRow = async (idx) => {
    const v = variants[idx]
    const payload = { sku: v.sku, attributeValues: v.attributeValues, price: Number(v.price), compareAtPrice: v.compareAtPrice ? Number(v.compareAtPrice) : null, stock: Number(v.stock) }
    try {
      if (v.id) await api.put(`/products/${id}/variants/${v.id}`, payload)
      else await api.post(`/products/${id}/variants`, payload)
      reload()
    } catch (err) {
      alert(err.response?.data?.message || 'Varyant kaydedilemedi.')
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSaving(true)
    try {
      if (isEdit) {
        await api.put(`/products/${id}`, form)
        reload()
      } else {
        const payload = {
          ...form,
          attributes,
          variants: variants.map(v => ({ sku: v.sku, attributeValues: v.attributeValues, price: Number(v.price), compareAtPrice: v.compareAtPrice ? Number(v.compareAtPrice) : null, stock: Number(v.stock) })),
        }
        const { data } = await api.post('/products', payload)
        navigate(`/admin/urunler/${data.id}`)
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Kaydedilemedi.')
    } finally {
      setSaving(false)
    }
  }

  const handleUpload = async () => {
    if (!pendingFiles || !pendingFiles.length) return
    const formData = new FormData()
    Array.from(pendingFiles).forEach(f => formData.append('images', f))
    if (newVariantTarget) formData.append('variantId', newVariantTarget)
    try {
      await api.post(`/products/${id}/images`, formData, { headers: { 'Content-Type': undefined } })
      setPendingFiles(null)
      reload()
    } catch (err) {
      alert(err.response?.data?.message || 'Görsel yüklenemedi.')
    }
  }
  const setPrimary = async (imageId) => { await api.put(`/products/${id}/images/${imageId}`, { isPrimary: true }); reload() }
  const deleteImage = async (imageId) => { if (confirm('Görsel silinsin mi?')) { await api.delete(`/products/${id}/images/${imageId}`); reload() } }

  return (
    <div style={{ maxWidth: 900 }}>
      <h1 style={{ marginBottom: 24 }}>{isEdit ? 'Ürünü Düzenle' : 'Yeni Ürün'}</h1>
      {error && <div style={{ background: '#fee2e2', color: 'var(--danger)', padding: 12, borderRadius: 8, marginBottom: 16 }}>{error}</div>}

      <form onSubmit={handleSubmit} className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14, marginBottom: 24 }}>
        <input className="input" placeholder="Ürün adı" required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
        <select className="input" value={form.categoryId} onChange={e => setForm({ ...form, categoryId: e.target.value })}>
          <option value="">Kategori seçin</option>
          {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <textarea className="input" placeholder="Açıklama" rows={3} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
        <div style={{ display: 'flex', gap: 20 }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <input type="checkbox" checked={form.featured} onChange={e => setForm({ ...form, featured: e.target.checked })} /> Öne çıkan
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <input type="checkbox" checked={form.isNew} onChange={e => setForm({ ...form, isNew: e.target.checked })} /> Yeni ürün
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <input type="checkbox" checked={form.isCampaign} onChange={e => setForm({ ...form, isCampaign: e.target.checked })} /> Kampanyalı
          </label>
          {isEdit && (
            <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <input type="checkbox" checked={form.active} onChange={e => setForm({ ...form, active: e.target.checked })} /> Aktif (vitrinde göster)
            </label>
          )}
        </div>

        <div>
          <div style={{ fontWeight: 600, marginBottom: 8 }}>Varyant Öznitelikleri (örn. Malzeme, Boy, Renk)</div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
            {attributes.map(a => (
              <span key={a.key} className="card" style={{ padding: '4px 10px', display: 'flex', alignItems: 'center', gap: 6 }}>
                {a.label}
                <button type="button" onClick={() => removeAttribute(a.key)} style={{ background: 'transparent', color: 'var(--danger)' }}>×</button>
              </span>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <input className="input" placeholder="Örn: Malzeme" value={newAttrLabel} onChange={e => setNewAttrLabel(e.target.value)} style={{ maxWidth: 240 }} />
            <button type="button" className="btn secondary" onClick={addAttribute}>+ Ekle</button>
          </div>
        </div>

        <div>
          <div style={{ fontWeight: 600, marginBottom: 8 }}>Varyantlar (SKU / Fiyat / Stok)</div>
          {variants.map((v, idx) => (
            <div key={v.id || idx} className="card" style={{ padding: 12, marginBottom: 8, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <input className="input" placeholder="SKU" style={{ width: 120 }} value={v.sku} onChange={e => updateVariantField(idx, 'sku', e.target.value)} />
              {attributes.map(a => (
                <input key={a.key} className="input" placeholder={a.label} style={{ width: 110 }}
                  value={v.attributeValues[a.key] || ''} onChange={e => updateVariantAttr(idx, a.key, e.target.value)} />
              ))}
              <input className="input" type="number" step="0.01" placeholder="Fiyat" style={{ width: 100 }} value={v.price} onChange={e => updateVariantField(idx, 'price', e.target.value)} />
              <input className="input" type="number" step="0.01" placeholder="Eski Fiyat" style={{ width: 110 }} value={v.compareAtPrice} onChange={e => updateVariantField(idx, 'compareAtPrice', e.target.value)} />
              <input className="input" type="number" placeholder="Stok" style={{ width: 80 }} value={v.stock} onChange={e => updateVariantField(idx, 'stock', e.target.value)} />
              {isEdit && <button type="button" className="btn secondary" onClick={() => saveVariantRow(idx)}>Kaydet</button>}
              <button type="button" onClick={() => removeVariantRow(idx)} style={{ color: 'var(--danger)', background: 'transparent' }}>Sil</button>
            </div>
          ))}
          <button type="button" className="btn secondary" onClick={addVariantRow}>+ Varyant Ekle</button>
        </div>

        <button className="btn" type="submit" disabled={saving}>{saving ? 'Kaydediliyor...' : isEdit ? 'Değişiklikleri Kaydet' : 'Ürünü Oluştur'}</button>
      </form>

      {isEdit && (
        <div className="card" style={{ padding: 20 }}>
          <h3 style={{ marginBottom: 12 }}>Görseller</h3>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
            {images.map(img => (
              <div key={img.id} style={{ position: 'relative' }}>
                <ImgOrEmoji src={img.url} style={{ width: 90, height: 90, borderRadius: 8, border: img.isPrimary ? '2px solid var(--brand)' : '1px solid var(--border)' }} />
                <div style={{ display: 'flex', gap: 4, marginTop: 4 }}>
                  <button onClick={() => setPrimary(img.id)} title="Ana görsel yap" style={{ fontSize: 11, background: 'transparent' }}>{img.isPrimary ? '★' : '☆'}</button>
                  <button onClick={() => deleteImage(img.id)} style={{ fontSize: 11, color: 'var(--danger)', background: 'transparent' }}>Sil</button>
                </div>
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input type="file" multiple accept="image/*" onChange={e => setPendingFiles(e.target.files)} />
            <select className="input" style={{ width: 200 }} value={newVariantTarget} onChange={e => setNewVariantTarget(e.target.value)}>
              <option value="">Genel görsel (tüm varyantlar)</option>
              {variants.filter(v => v.id).map(v => <option key={v.id} value={v.id}>{v.sku}</option>)}
            </select>
            <button type="button" className="btn secondary" onClick={handleUpload}>Yükle</button>
          </div>
        </div>
      )}
    </div>
  )
}
