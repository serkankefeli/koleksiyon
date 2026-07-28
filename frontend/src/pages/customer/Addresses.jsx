import { useEffect, useState } from 'react'
import api from '../../api/axios'

const emptyForm = { label: 'Ev', recipientName: '', phone: '', address: '', city: '', district: '', isDefault: false }

export default function Addresses() {
  const [addresses, setAddresses] = useState([])
  const [form, setForm] = useState(emptyForm)
  const [showForm, setShowForm] = useState(false)
  const [error, setError] = useState('')

  const load = () => api.get('/customers/addresses').then(r => setAddresses(r.data)).catch(() => {})
  useEffect(() => { load() }, [])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    try {
      await api.post('/customers/addresses', form)
      setForm(emptyForm)
      setShowForm(false)
      load()
    } catch (err) {
      setError(err.response?.data?.message || 'Adres eklenemedi.')
    }
  }

  const handleDelete = async (id) => {
    if (!confirm('Bu adresi silmek istediğinize emin misiniz?')) return
    await api.delete(`/customers/addresses/${id}`)
    load()
  }

  const makeDefault = async (addr) => {
    await api.put(`/customers/addresses/${addr.id}`, { isDefault: true })
    load()
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
        <h3>Adreslerim</h3>
        <button className="btn secondary" onClick={() => setShowForm(s => !s)}>{showForm ? 'Vazgeç' : '+ Yeni Adres'}</button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 20, maxWidth: 480 }}>
          {error && <div style={{ color: 'var(--danger)', fontSize: 14 }}>{error}</div>}
          <input className="input" placeholder="Etiket (Ev, İş...)" value={form.label} onChange={e => setForm({ ...form, label: e.target.value })} />
          <input className="input" placeholder="Alıcı Ad Soyad" required value={form.recipientName} onChange={e => setForm({ ...form, recipientName: e.target.value })} />
          <input className="input" placeholder="Telefon" required value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} />
          <input className="input" placeholder="Adres" required value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <input className="input" placeholder="Şehir" required value={form.city} onChange={e => setForm({ ...form, city: e.target.value })} />
            <input className="input" placeholder="İlçe" value={form.district} onChange={e => setForm({ ...form, district: e.target.value })} />
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14 }}>
            <input type="checkbox" checked={form.isDefault} onChange={e => setForm({ ...form, isDefault: e.target.checked })} /> Varsayılan adres yap
          </label>
          <button className="btn" type="submit">Adresi Kaydet</button>
        </form>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {addresses.map(a => (
          <div key={a.id} className="card" style={{ padding: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <div style={{ fontWeight: 700 }}>{a.label} {a.isDefault && <span style={{ fontSize: 11, color: 'var(--success)', fontWeight: 700 }}>· VARSAYILAN</span>}</div>
              <div>{a.recipientName} — {a.phone}</div>
              <div style={{ color: 'var(--text-muted)' }}>{a.address}, {a.district} / {a.city}</div>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              {!a.isDefault && <button className="btn secondary" style={{ padding: '6px 12px', fontSize: 13 }} onClick={() => makeDefault(a)}>Varsayılan Yap</button>}
              <button onClick={() => handleDelete(a.id)} style={{ color: 'var(--danger)', background: 'transparent' }}>Sil</button>
            </div>
          </div>
        ))}
        {addresses.length === 0 && <p style={{ color: 'var(--text-muted)' }}>Henüz kayıtlı adresiniz yok.</p>}
      </div>
    </div>
  )
}
