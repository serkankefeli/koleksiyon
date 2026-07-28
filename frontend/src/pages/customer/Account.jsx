import { useState } from 'react'
import api from '../../api/axios'
import useCustomerAuth from '../../hooks/useCustomerAuth'

export default function Account() {
  const { user } = useCustomerAuth()
  const [form, setForm] = useState({ name: user.name, phone: user.phone || '' })
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '' })
  const [savedMsg, setSavedMsg] = useState('')
  const [pwMsg, setPwMsg] = useState('')
  const [error, setError] = useState('')
  const [pwError, setPwError] = useState('')

  const handleProfileSubmit = async (e) => {
    e.preventDefault()
    setError(''); setSavedMsg('')
    try {
      await api.put('/customers/profile', form)
      setSavedMsg('Profil güncellendi.')
    } catch (err) {
      setError(err.response?.data?.message || 'Güncellenemedi.')
    }
  }

  const handlePasswordSubmit = async (e) => {
    e.preventDefault()
    setPwError(''); setPwMsg('')
    try {
      await api.put('/customers/profile/password', pwForm)
      setPwMsg('Şifre güncellendi.')
      setPwForm({ currentPassword: '', newPassword: '' })
    } catch (err) {
      setPwError(err.response?.data?.message || 'Güncellenemedi.')
    }
  }

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24, maxWidth: 800 }}>
      <form onSubmit={handleProfileSubmit} className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <h3>Profil Bilgileri</h3>
        {error && <div style={{ color: 'var(--danger)', fontSize: 14 }}>{error}</div>}
        {savedMsg && <div style={{ color: 'var(--success)', fontSize: 14 }}>{savedMsg}</div>}
        <input className="input" value={user.email} disabled style={{ opacity: 0.6 }} />
        <input className="input" placeholder="Ad Soyad" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
        <input className="input" placeholder="Telefon" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} />
        <button className="btn" type="submit">Kaydet</button>
      </form>

      <form onSubmit={handlePasswordSubmit} className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <h3>Şifre Değiştir</h3>
        {pwError && <div style={{ color: 'var(--danger)', fontSize: 14 }}>{pwError}</div>}
        {pwMsg && <div style={{ color: 'var(--success)', fontSize: 14 }}>{pwMsg}</div>}
        <input className="input" type="password" placeholder="Mevcut şifre" value={pwForm.currentPassword} onChange={e => setPwForm({ ...pwForm, currentPassword: e.target.value })} />
        <input className="input" type="password" placeholder="Yeni şifre" value={pwForm.newPassword} onChange={e => setPwForm({ ...pwForm, newPassword: e.target.value })} />
        <button className="btn secondary" type="submit">Şifreyi Güncelle</button>
      </form>
    </div>
  )
}
