import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import useCustomerAuth from '../../hooks/useCustomerAuth'

export default function Register() {
  const { register } = useCustomerAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ name: '', email: '', password: '', phone: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const update = (key) => (e) => setForm(prev => ({ ...prev, [key]: e.target.value }))

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await register(form)
      navigate('/hesap')
    } catch (err) {
      setError(err.response?.data?.message || 'Kayıt başarısız.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{ maxWidth: 400, margin: '40px auto' }}>
      <form onSubmit={handleSubmit} className="card" style={{ padding: 32, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <h2 style={{ textAlign: 'center', marginBottom: 8 }}>Hesap Oluştur</h2>
        {error && <div style={{ background: '#fee2e2', color: 'var(--danger)', padding: 10, borderRadius: 8, fontSize: 14 }}>{error}</div>}
        <input className="input" placeholder="Ad Soyad" required value={form.name} onChange={update('name')} />
        <input className="input" type="email" placeholder="E-posta" required value={form.email} onChange={update('email')} />
        <input className="input" placeholder="Telefon" value={form.phone} onChange={update('phone')} />
        <input className="input" type="password" placeholder="Şifre (en az 6 karakter)" required value={form.password} onChange={update('password')} />
        <button className="btn" type="submit" disabled={loading}>{loading ? 'Kaydediliyor...' : 'Kayıt Ol'}</button>
        <div style={{ textAlign: 'center', fontSize: 14, color: 'var(--text-muted)' }}>
          Zaten hesabın var mı? <Link to="/hesap/giris" style={{ color: 'var(--brand)', fontWeight: 600 }}>Giriş yap</Link>
        </div>
      </form>
    </div>
  )
}
