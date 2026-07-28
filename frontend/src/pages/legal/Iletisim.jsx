import { useState } from 'react'
import api from '../../api/axios'
import usePublicSettings from '../../hooks/usePublicSettings'
import LegalPageLayout from '../../components/LegalPageLayout'

export default function Iletisim() {
  const { companyAddress, companyPhone, companyEmail } = usePublicSettings()
  const [form, setForm] = useState({ name: '', email: '', message: '' })
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(''); setStatus('')
    setSending(true)
    try {
      const { data } = await api.post('/contact', form)
      setStatus(data.message)
      setForm({ name: '', email: '', message: '' })
    } catch (err) {
      setError(err.response?.data?.message || 'Gönderilemedi, lütfen tekrar deneyin.')
    } finally {
      setSending(false)
    }
  }

  return (
    <LegalPageLayout title="İletişim">
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-8)' }}>
        <div>
          <h2>Bize Ulaşın</h2>
          <p><b>Adres:</b> {companyAddress || 'Henüz eklenmedi (Admin Panel > Ayarlar)'}</p>
          <p><b>Telefon:</b> {companyPhone || 'Henüz eklenmedi'}</p>
          <p><b>E-posta:</b> {companyEmail || 'Henüz eklenmedi'}</p>
        </div>

        <form onSubmit={handleSubmit} className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12, height: 'fit-content' }}>
          {error && <div style={{ color: 'var(--danger)', fontSize: 14 }}>{error}</div>}
          {status && <div style={{ color: 'var(--success)', fontSize: 14 }}>{status}</div>}
          <input className="input" placeholder="Ad Soyad" required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
          <input className="input" type="email" placeholder="E-posta" required value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
          <textarea className="input" placeholder="Mesajınız" rows={5} required value={form.message} onChange={e => setForm({ ...form, message: e.target.value })} />
          <button className="btn" type="submit" disabled={sending}>{sending ? 'Gönderiliyor...' : 'Gönder'}</button>
        </form>
      </div>
    </LegalPageLayout>
  )
}
