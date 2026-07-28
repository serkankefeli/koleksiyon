import { useState } from 'react'
import api from '../api/axios'

export default function CouponField({ subtotal, applied, onApply, onRemove }) {
  const [code, setCode] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleApply = async () => {
    if (!code.trim()) return
    setLoading(true)
    setError(''); setMessage('')
    try {
      const { data } = await api.post('/coupons/validate', { code: code.trim(), subtotal })
      if (!data.valid) {
        setError(data.message)
        return
      }
      onApply({ code: data.code, discountAmount: data.discountAmount })
      setMessage(`Kupon uygulandı: -₺${data.discountAmount.toLocaleString('tr-TR')}`)
    } catch {
      setError('Kupon kontrol edilemedi.')
    } finally {
      setLoading(false)
    }
  }

  if (applied) {
    return (
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--success-bg, #dcfce7)', padding: '10px 14px', borderRadius: 8, fontSize: 14 }}>
        <span>🎟️ <strong>{applied.code}</strong> uygulandı (-₺{applied.discountAmount.toLocaleString('tr-TR')})</span>
        <button type="button" onClick={onRemove} style={{ background: 'transparent', color: 'var(--danger)', fontSize: 13 }}>Kaldır</button>
      </div>
    )
  }

  return (
    <div>
      <div style={{ display: 'flex', gap: 8 }}>
        <input className="input" placeholder="Kupon kodu" value={code} onChange={e => setCode(e.target.value)} />
        <button type="button" className="btn secondary" onClick={handleApply} disabled={loading}>{loading ? '...' : 'Uygula'}</button>
      </div>
      {error && <div style={{ color: 'var(--danger)', fontSize: 13, marginTop: 6 }}>{error}</div>}
      {message && <div style={{ color: 'var(--success)', fontSize: 13, marginTop: 6 }}>{message}</div>}
    </div>
  )
}
