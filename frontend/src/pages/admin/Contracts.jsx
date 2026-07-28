import { useEffect, useState } from 'react'
import api from '../../api/axios'

const CONTRACT_TYPES = [
  { slug: 'mesafeli-satis-sozlesmesi', title: 'Mesafeli Satış Sözleşmesi' },
  { slug: 'kvkk', title: 'KVKK Aydınlatma Metni' },
  { slug: 'gizlilik-politikasi', title: 'Gizlilik Politikası' },
  { slug: 'iade-teslimat', title: 'İade ve Teslimat Koşulları' },
  { slug: 'hakkimizda', title: 'Hakkımızda Metni' },
]

export default function Contracts() {
  const [contracts, setContracts] = useState({})
  const [activeSlug, setActiveSlug] = useState('mesafeli-satis-sozlesmesi')
  const [content, setContent] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    api.get('/contracts')
      .then(res => {
        setContracts(res.data || {})
        setContent(res.data?.[activeSlug] || '')
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const handleSlugChange = (slug) => {
    setActiveSlug(slug)
    setContent(contracts[slug] || '')
    setSaved(false)
    setError('')
  }

  const handleSave = async () => {
    setSaving(true)
    setError('')
    setSaved(false)
    try {
      await api.put(`/contracts/${activeSlug}`, { content })
      setContracts(prev => ({ ...prev, [activeSlug]: content }))
      setSaved(true)
      setTimeout(() => setSaved(false), 2500)
    } catch (err) {
      setError(err.response?.data?.message || 'Sözleşme kaydedilemedi.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <p style={{ padding: 20 }}>Yükleniyor...</p>

  const activeContract = CONTRACT_TYPES.find(c => c.slug === activeSlug)

  return (
    <div style={{ maxWidth: 900 }}>
      <h1 style={{ marginBottom: 8 }}>Sözleşmeler ve Yasal Metinler</h1>
      <p style={{ color: 'var(--text-muted)', marginBottom: 24 }}>
        Mağaza ön yüzünde yer alan yasal metinleri ve sözleşmeleri buradan güncelleyebilirsiniz.
      </p>

      {error && (
        <div style={{ background: '#fee2e2', color: 'var(--danger)', padding: 12, borderRadius: 8, marginBottom: 16 }}>
          {error}
        </div>
      )}
      {saved && (
        <div style={{ background: '#dcfce7', color: 'var(--success)', padding: 12, borderRadius: 8, marginBottom: 16 }}>
          {activeContract.title} başarıyla güncellendi!
        </div>
      )}

      {/* Sözleşme Sekmeleri */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 20 }}>
        {CONTRACT_TYPES.map(item => (
          <button
            key={item.slug}
            type="button"
            className={`btn ${activeSlug === item.slug ? '' : 'ghost'}`}
            style={{ fontSize: 14 }}
            onClick={() => handleSlugChange(item.slug)}
          >
            {item.title}
          </button>
        ))}
      </div>

      <div className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ margin: 0 }}>{activeContract.title} Düzenleme</h3>
          <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
            Kullanılabilir Dinamik Değişkenler: <code>{"{{companyName}}"}</code>, <code>{"{{companyAddress}}"}</code>, <code>{"{{companyEmail}}"}</code>, <code>{"{{companyPhone}}"}</code>
          </span>
        </div>

        <textarea
          rows={16}
          className="input"
          style={{ fontFamily: 'monospace', fontSize: 13, lineHeight: 1.6, padding: 12 }}
          placeholder={`${activeContract.title} metnini buraya yazın. Güvenli başlık, paragraf, liste ve kalın/italik HTML etiketleri desteklenir...`}
          value={content}
          onChange={(e) => setContent(e.target.value)}
        />

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <button
            type="button"
            className="btn ghost text-danger"
            onClick={() => {
              if (window.confirm('Bu sözleşmeyi boşaltmak istediğinize emin misiniz?')) {
                setContent('')
              }
            }}
          >
            Temizle
          </button>

          <button
            type="button"
            className="btn"
            disabled={saving}
            onClick={handleSave}
          >
            {saving ? 'Kaydediliyor...' : 'Değişiklikleri Kaydet'}
          </button>
        </div>
      </div>
    </div>
  )
}
