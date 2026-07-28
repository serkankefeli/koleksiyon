import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import useAdminAuth from '../../hooks/useAdminAuth'

export default function Login() {
  const { login } = useAdminAuth()
  const navigate = useNavigate()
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
      navigate('/admin')
    } catch (err) {
      setError(err.response?.data?.message || 'Giriş başarısız.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg)' }}>
      <form onSubmit={handleSubmit} className="card" style={{ padding: 32, width: 360, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <h2 style={{ textAlign: 'center', marginBottom: 8 }}>📿 koleksiyon.me Admin</h2>
        {error && <div style={{ background: '#fee2e2', color: 'var(--danger)', padding: 10, borderRadius: 8, fontSize: 14 }}>{error}</div>}
        <input className="input" type="email" placeholder="E-posta" required value={email} onChange={e => setEmail(e.target.value)} />
        <input className="input" type="password" placeholder="Şifre" required value={password} onChange={e => setPassword(e.target.value)} />
        <button className="btn" type="submit" disabled={loading}>{loading ? 'Giriş yapılıyor...' : 'Giriş Yap'}</button>
      </form>
    </div>
  )
}
