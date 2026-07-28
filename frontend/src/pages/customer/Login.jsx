import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import useCustomerAuth from '../../hooks/useCustomerAuth'

export default function Login() {
  const { login } = useCustomerAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await login(email, password)
      navigate(searchParams.get('next') || '/hesap')
    } catch (err) {
      setError(err.response?.data?.message || 'Giriş başarısız.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{ maxWidth: 400, margin: '40px auto' }}>
      <form onSubmit={handleSubmit} className="card" style={{ padding: 32, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <h2 style={{ textAlign: 'center', marginBottom: 8 }}>Hesabıma Giriş Yap</h2>
        {error && <div style={{ background: '#fee2e2', color: 'var(--danger)', padding: 10, borderRadius: 8, fontSize: 14 }}>{error}</div>}
        <input className="input" type="email" placeholder="E-posta" required value={email} onChange={e => setEmail(e.target.value)} />
        <input className="input" type="password" placeholder="Şifre" required value={password} onChange={e => setPassword(e.target.value)} />
        <button className="btn" type="submit" disabled={loading}>{loading ? 'Giriş yapılıyor...' : 'Giriş Yap'}</button>
        <div style={{ textAlign: 'center', fontSize: 14, color: 'var(--text-muted)' }}>
          Hesabın yok mu? <Link to="/hesap/kayit" style={{ color: 'var(--brand)', fontWeight: 600 }}>Kayıt ol</Link>
        </div>
      </form>
    </div>
  )
}
