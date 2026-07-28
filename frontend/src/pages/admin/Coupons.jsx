import { useEffect, useState } from 'react'
import api from '../../api/axios'

const emptyForm = { code: '', type: 'percentage', value: '', minSubtotal: '', maxUses: '', expiresAt: '' }

export default function Coupons() {
  const [coupons, setCoupons] = useState([])
  const [form, setForm] = useState(emptyForm)
  const [showForm, setShowForm] = useState(false)
  const [error, setError] = useState('')

  const load = () => api.get('/coupons').then(r => setCoupons(r.data)).catch(() => {})
  useEffect(() => { load() }, [])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    try {
      await api.post('/coupons', {
        code: form.code, type: form.type, value: Number(form.value),
        minSubtotal: form.minSubtotal ? Number(form.minSubtotal) : 0,
        maxUses: form.maxUses ? Number(form.maxUses) : null,
        expiresAt: form.expiresAt || null,
      })
      setForm(emptyForm)
      setShowForm(false)
      load()
    } catch (err) {
      setError(err.response?.data?.message || 'Kupon oluşturulamadı.')
    }
  }

  const toggleActive = async (c) => {
    await api.put(`/coupons/${c.id}`, { active: !c.active })
    load()
  }

  const handleDelete = async (id) => {
    if (!confirm('Bu kuponu silmek istediğinize emin misiniz?')) return
    await api.delete(`/coupons/${id}`)
    load()
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 24 }}>
        <h1>Kuponlar</h1>
        <button className="btn" onClick={() => setShowForm(s => !s)}>{showForm ? 'Vazgeç' : '+ Yeni Kupon'}</button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="card" style={{ padding: 20, display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 24, alignItems: 'flex-end' }}>
          {error && <div style={{ color: 'var(--danger)', width: '100%' }}>{error}</div>}
          <div>
            <div style={{ fontSize: 12, marginBottom: 4 }}>Kod</div>
            <input className="input" placeholder="YAZ2026" required value={form.code} onChange={e => setForm({ ...form, code: e.target.value })} style={{ width: 140 }} />
          </div>
          <div>
            <div style={{ fontSize: 12, marginBottom: 4 }}>Tür</div>
            <select className="input" value={form.type} onChange={e => setForm({ ...form, type: e.target.value })} style={{ width: 140 }}>
              <option value="percentage">Yüzde (%)</option>
              <option value="fixed">Sabit Tutar (₺)</option>
            </select>
          </div>
          <div>
            <div style={{ fontSize: 12, marginBottom: 4 }}>Değer</div>
            <input className="input" type="number" step="0.01" required value={form.value} onChange={e => setForm({ ...form, value: e.target.value })} style={{ width: 100 }} />
          </div>
          <div>
            <div style={{ fontSize: 12, marginBottom: 4 }}>Min. Sepet (₺)</div>
            <input className="input" type="number" step="0.01" value={form.minSubtotal} onChange={e => setForm({ ...form, minSubtotal: e.target.value })} style={{ width: 120 }} />
          </div>
          <div>
            <div style={{ fontSize: 12, marginBottom: 4 }}>Maks. Kullanım</div>
            <input className="input" type="number" placeholder="Sınırsız" value={form.maxUses} onChange={e => setForm({ ...form, maxUses: e.target.value })} style={{ width: 110 }} />
          </div>
          <div>
            <div style={{ fontSize: 12, marginBottom: 4 }}>Son Kullanım Tarihi</div>
            <input className="input" type="date" value={form.expiresAt} onChange={e => setForm({ ...form, expiresAt: e.target.value })} style={{ width: 150 }} />
          </div>
          <button className="btn" type="submit">Oluştur</button>
        </form>
      )}

      <div className="card">
        {coupons.map(c => (
          <div key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 16, padding: 14, borderBottom: '1px solid var(--border)' }}>
            <div style={{ width: 120, fontWeight: 700 }}>{c.code}</div>
            <div style={{ width: 140 }}>{c.type === 'percentage' ? `%${c.value}` : `₺${c.value}`}</div>
            <div style={{ width: 160, fontSize: 13, color: 'var(--text-muted)' }}>{c.usedCount} / {c.maxUses ?? '∞'} kullanım</div>
            <div style={{ width: 140, fontSize: 13, color: 'var(--text-muted)' }}>{c.expiresAt ? new Date(c.expiresAt).toLocaleDateString('tr-TR') : 'Süresiz'}</div>
            <div style={{ flex: 1, fontSize: 13, color: c.active ? 'var(--success)' : 'var(--text-muted)' }}>{c.active ? 'Aktif' : 'Pasif'}</div>
            <button className="btn secondary" style={{ padding: '6px 12px' }} onClick={() => toggleActive(c)}>{c.active ? 'Pasifleştir' : 'Aktifleştir'}</button>
            <button onClick={() => handleDelete(c.id)} style={{ color: 'var(--danger)', background: 'transparent' }}>Sil</button>
          </div>
        ))}
        {coupons.length === 0 && <div style={{ padding: 14, color: 'var(--text-muted)' }}>Henüz kupon yok.</div>}
      </div>
    </div>
  )
}
