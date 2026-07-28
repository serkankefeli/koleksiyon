import { useEffect, useState } from 'react'
import api from '../../api/axios'

const STATUS_LABELS = {
  pending: 'Bekliyor',
  approved: 'Onaylandı',
  rejected: 'Reddedildi',
  completed: 'Tamamlandı',
}

export default function Returns() {
  const [requests, setRequests] = useState([])
  const [filter, setFilter] = useState('')
  const [notes, setNotes] = useState({})
  const [saving, setSaving] = useState('')
  const [error, setError] = useState('')

  const load = () => api.get('/returns', { params: { status: filter || undefined } })
    .then(r => {
      setRequests(r.data)
      setNotes(Object.fromEntries(r.data.map(item => [item.id, item.adminNote || ''])))
    })
    .catch(() => setError('İade talepleri yüklenemedi.'))

  useEffect(() => { load() }, [filter])

  const update = async (request, status) => {
    setSaving(request.id)
    setError('')
    try {
      await api.put(`/returns/${request.id}`, { status, adminNote: notes[request.id] || '' })
      await load()
    } catch (err) {
      setError(err.response?.data?.message || 'İade talebi güncellenemedi.')
    } finally {
      setSaving('')
    }
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, alignItems: 'center', marginBottom: 20 }}>
        <div>
          <h1>İade Talepleri</h1>
          <p style={{ color: 'var(--text-muted)' }}>Talebi değerlendirin; para iadesini Siparişler ekranından ayrıca tamamlayın.</p>
        </div>
        <select className="input" value={filter} onChange={e => setFilter(e.target.value)} style={{ width: 180 }}>
          <option value="">Tüm durumlar</option>
          {Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>

      {error && <div style={{ color: 'var(--danger)', marginBottom: 12 }}>{error}</div>}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {requests.map(request => (
          <div key={request.id} className="card" style={{ padding: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, marginBottom: 10 }}>
              <div>
                <strong>{request.orderNumber}</strong> — {request.customerName}
                <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>{request.customerEmail} · {new Date(request.createdAt).toLocaleString('tr-TR')}</div>
              </div>
              <span className={`badge ${request.status === 'completed' ? 'success' : request.status === 'rejected' ? 'danger' : 'warning'}`}>
                {STATUS_LABELS[request.status]}
              </span>
            </div>
            <div style={{ background: 'var(--gray-50)', padding: 12, borderRadius: 8, marginBottom: 12, whiteSpace: 'pre-wrap' }}>
              {request.reason}
            </div>
            <textarea
              className="input"
              rows={2}
              placeholder="Müşteriye gösterilecek yönetici notu"
              value={notes[request.id] || ''}
              onChange={e => setNotes(prev => ({ ...prev, [request.id]: e.target.value }))}
              style={{ marginBottom: 10 }}
            />
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {Object.entries(STATUS_LABELS).map(([status, label]) => (
                <button
                  key={status}
                  className={status === request.status ? 'btn sm' : 'btn secondary sm'}
                  disabled={saving === request.id}
                  onClick={() => update(request, status)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        ))}
        {!requests.length && <div className="card" style={{ padding: 20, color: 'var(--text-muted)' }}>İade talebi bulunmuyor.</div>}
      </div>
    </div>
  )
}
