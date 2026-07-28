import { useEffect, useState } from 'react'
import api from '../../api/axios'

export default function Settings() {
  const [form, setForm] = useState(null)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')
  const [uploadingLogo, setUploadingLogo] = useState(false)

  useEffect(() => { api.get('/settings').then(r => setForm(r.data)).catch(() => setForm({})) }, [])

  const update = (key) => (e) => setForm(prev => ({ ...prev, [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }))

  const handleLogoUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadingLogo(true)
    setError('')
    try {
      const formData = new FormData()
      formData.append('logo', file)
      const { data } = await api.post('/settings/logo', formData, {
        headers: { 'Content-Type': undefined }
      })
      setForm(prev => ({ ...prev, siteLogo: data.siteLogo }))
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    } catch (err) {
      setError(err.response?.data?.message || 'Logo yüklenemedi.')
    } finally {
      setUploadingLogo(false)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(''); setSaved(false)
    try {
      const { data } = await api.put('/settings', form)
      setForm(data)
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    } catch (err) {
      setError(err.response?.data?.message || 'Kaydedilemedi.')
    }
  }

  if (!form) return <p style={{ padding: 20 }}>Yükleniyor...</p>

  return (
    <div style={{ maxWidth: 1200, margin: '0 auto' }}>
      <form onSubmit={handleSubmit}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, flexWrap: 'wrap', gap: 16 }}>
          <div>
            <h1 style={{ margin: 0, fontSize: 28 }}>Sistem ve Entegrasyon Ayarları</h1>
            <p style={{ color: 'var(--text-muted)', margin: '4px 0 0 0', fontSize: 14 }}>
              Mağaza görünümü, firma bilgileri, ödeme, kargo ve bildirim ayarlarını buradan yönetin.
            </p>
          </div>
          <button className="btn" type="submit" style={{ padding: '10px 24px', fontSize: 15, fontWeight: 600 }}>
            💾 Tüm Değişiklikleri Kaydet
          </button>
        </div>

        {error && <div style={{ background: '#fee2e2', color: 'var(--danger)', padding: 14, borderRadius: 8, marginBottom: 20, fontWeight: 500 }}>{error}</div>}
        {saved && <div style={{ background: '#dcfce7', color: 'var(--success)', padding: 14, borderRadius: 8, marginBottom: 20, fontWeight: 500 }}>Ayarlar başarıyla kaydedildi!</div>}

        {/* Yan Yana Izgara (Grid) Düzeni */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 24, alignItems: 'start' }}>

          {/* Kart 1: Logo & Görünüm */}
          <div className="card" style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 16 }}>
            <h3 style={{ margin: 0, fontSize: 17, display: 'flex', alignItems: 'center', gap: 8, borderBottom: '1px solid var(--border)', paddingBottom: 12 }}>
              🎨 Site Logosu & Görünüm
            </h3>

            <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', background: '#f8fafc', padding: 10, borderRadius: 8, border: '1px solid var(--border)' }}>
              <input type="checkbox" checked={!!form.maintenanceMode} onChange={update('maintenanceMode')} />
              <span style={{ fontWeight: 600, fontSize: 14 }}>Bakım Modu (Siteyi Geçici Kapat)</span>
            </label>

            <div>
              <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)', display: 'block', marginBottom: 6 }}>Site Logosu</label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {form.siteLogo ? (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: 10, background: '#f8fafc', borderRadius: 8, border: '1px solid var(--border)' }}>
                    <img src={form.siteLogo} alt="Site Logosu" style={{ maxHeight: 45, maxWidth: 160, objectFit: 'contain' }} />
                    <button type="button" className="btn ghost sm text-danger" onClick={() => setForm(prev => ({ ...prev, siteLogo: '' }))}>
                      Kaldır
                    </button>
                  </div>
                ) : (
                  <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>Henüz özel bir logo yüklenmedi.</div>
                )}

                <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                  <input type="file" accept="image/*" onChange={handleLogoUpload} disabled={uploadingLogo} style={{ fontSize: 13 }} />
                  {uploadingLogo && <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Yükleniyor...</span>}
                </div>

                <input className="input" placeholder="Veya harici logo URL adresi girin (https://...)" value={form.siteLogo || ''} onChange={update('siteLogo')} />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)', display: 'block', marginBottom: 6 }}>Navbar Rengi</label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <input type="color" value={form.navbarColor || '#1e3a5f'} onChange={update('navbarColor')} style={{ width: 48, height: 38, padding: 2, border: '1px solid var(--border)', borderRadius: 8, cursor: 'pointer' }} />
                  <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>{form.navbarColor || '#1e3a5f'}</span>
                </label>
              </div>

              <div>
                <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)', display: 'block', marginBottom: 6 }}>Buton & Marka Rengi</label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <input type="color" value={form.buttonColor || '#e56600'} onChange={update('buttonColor')} style={{ width: 48, height: 38, padding: 2, border: '1px solid var(--border)', borderRadius: 8, cursor: 'pointer' }} />
                  <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>{form.buttonColor || '#e56600'}</span>
                </label>
              </div>
            </div>
          </div>

          {/* Kart 2: Firma Bilgileri */}
          <div className="card" style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <h3 style={{ margin: 0, fontSize: 17, display: 'flex', alignItems: 'center', gap: 8, borderBottom: '1px solid var(--border)', paddingBottom: 12 }}>
              🏢 Firma Bilgileri (Yasal & İletişim)
            </h3>

            <div>
              <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>Firma / İşletme Adı</label>
              <input className="input" placeholder="Firma Adı" value={form.companyName || ''} onChange={update('companyName')} />
            </div>

            <div>
              <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>Açık Adres</label>
              <textarea className="input" rows={2} placeholder="Adres" value={form.companyAddress || ''} onChange={update('companyAddress')} />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div>
                <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>Telefon</label>
                <input className="input" placeholder="Telefon" value={form.companyPhone || ''} onChange={update('companyPhone')} />
              </div>
              <div>
                <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>E-posta</label>
                <input className="input" type="email" placeholder="E-posta" value={form.companyEmail || ''} onChange={update('companyEmail')} />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div>
                <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>Vergi / TC No</label>
                <input className="input" placeholder="Vergi No" value={form.companyTaxId || ''} onChange={update('companyTaxId')} />
              </div>
              <div>
                <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>WhatsApp Hattı</label>
                <input className="input" placeholder="905551112233" value={form.whatsappNumber || ''} onChange={update('whatsappNumber')} />
              </div>
            </div>
          </div>

          {/* Kart 3: Kargo ve Teslimat */}
          <div className="card" style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <h3 style={{ margin: 0, fontSize: 17, display: 'flex', alignItems: 'center', gap: 8, borderBottom: '1px solid var(--border)', paddingBottom: 12 }}>
              🚚 Kargo ve Teslimat Ayarları
            </h3>

            <div>
              <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>Anlaşmalı Varsayılan Kargo Firması</label>
              <select className="input" value={form.defaultCarrier || 'yurtici'} onChange={update('defaultCarrier')}>
                <option value="yurtici">Yurtiçi Kargo</option>
                <option value="aras">Aras Kargo</option>
                <option value="mng">MNG Kargo</option>
                <option value="surat">Sürat Kargo</option>
                <option value="ptt">PTT Kargo</option>
              </select>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div>
                <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>Sabit Kargo Ücreti (₺)</label>
                <input className="input" type="number" step="0.01" placeholder="30" value={form.shippingFee || ''} onChange={update('shippingFee')} />
              </div>
              <div>
                <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>Ücretsiz Kargo Sınırı (₺)</label>
                <input className="input" type="number" step="0.01" placeholder="500" value={form.freeShippingThreshold || ''} onChange={update('freeShippingThreshold')} />
              </div>
            </div>

            <div>
              <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>Kargo Anlaşma / Müşteri Kodu</label>
              <input className="input" placeholder="Anlaşma Kodu (örn. 123456789)" value={form.shippingAccountCode || ''} onChange={update('shippingAccountCode')} />
            </div>
          </div>

          {/* Kart 4: İyzico Ödeme */}
          <div className="card" style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <h3 style={{ margin: 0, fontSize: 17, display: 'flex', alignItems: 'center', gap: 8, borderBottom: '1px solid var(--border)', paddingBottom: 12 }}>
              💳 İyzico Ödeme Entegrasyonu
            </h3>

            <div>
              <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>Çalışma Modu</label>
              <select className="input" value={form.iyzicoMode || 'sandbox'} onChange={update('iyzicoMode')}>
                <option value="sandbox">Test (Sandbox)</option>
                <option value="production">Canlı (Production)</option>
              </select>
            </div>

            <div>
              <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>API Key</label>
              <input className="input" placeholder="API Key" value={form.iyzicoApiKey || ''} onChange={update('iyzicoApiKey')} />
            </div>

            <div>
              <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>Secret Key</label>
              <input className="input" type="password" placeholder="Secret Key (mevcutsa boş bırakabilirsiniz)" value={form.iyzicoSecretKey || ''} onChange={update('iyzicoSecretKey')} />
            </div>

            <div>
              <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>Site Adresi (URL)</label>
              <input className="input" placeholder="https://koleksiyon.me" value={form.siteUrl || ''} onChange={update('siteUrl')} />
            </div>
          </div>

          {/* Kart 5: Netgsm SMS */}
          <div className="card" style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <h3 style={{ margin: 0, fontSize: 17, display: 'flex', alignItems: 'center', gap: 8, borderBottom: '1px solid var(--border)', paddingBottom: 12 }}>
              📲 Netgsm SMS Bildirimleri
            </h3>

            <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', background: '#f8fafc', padding: 10, borderRadius: 8, border: '1px solid var(--border)' }}>
              <input type="checkbox" checked={!!form.netgsmEnabled} onChange={update('netgsmEnabled')} />
              <span style={{ fontWeight: 600, fontSize: 14 }}>Netgsm SMS Aktif</span>
            </label>

            <div>
              <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>Netgsm Kullanıcı Adı</label>
              <input className="input" placeholder="Kullanıcı Adı" value={form.netgsmUsercode || ''} onChange={update('netgsmUsercode')} />
            </div>

            <div>
              <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>Netgsm Şifre</label>
              <input className="input" type="password" placeholder="Şifre (mevcutsa boş bırakabilirsiniz)" value={form.netgsmPassword || ''} onChange={update('netgsmPassword')} />
            </div>

            <div>
              <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>Gönderen Başlığı (Orjinatör)</label>
              <input className="input" placeholder="KOLEKSIYON" value={form.netgsmHeader || ''} onChange={update('netgsmHeader')} />
            </div>
          </div>

          {/* Kart 6: SMTP E-posta */}
          <div className="card" style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <h3 style={{ margin: 0, fontSize: 17, display: 'flex', alignItems: 'center', gap: 8, borderBottom: '1px solid var(--border)', paddingBottom: 12 }}>
              ✉️ SMTP E-posta Sunucusu
            </h3>

            <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', background: '#f8fafc', padding: 10, borderRadius: 8, border: '1px solid var(--border)' }}>
              <input type="checkbox" checked={!!form.smtpEnabled} onChange={update('smtpEnabled')} />
              <span style={{ fontWeight: 600, fontSize: 14 }}>SMTP E-posta Aktif</span>
            </label>

            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 10 }}>
              <div>
                <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>SMTP Host</label>
                <input className="input" placeholder="smtp.gmail.com" value={form.smtpHost || ''} onChange={update('smtpHost')} />
              </div>
              <div>
                <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>Port</label>
                <input className="input" placeholder="587" value={form.smtpPort || ''} onChange={update('smtpPort')} />
              </div>
            </div>

            <div>
              <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>SMTP Kullanıcı</label>
              <input className="input" placeholder="Kullanıcı e-posta" value={form.smtpUser || ''} onChange={update('smtpUser')} />
            </div>

            <div>
              <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>SMTP Şifre</label>
              <input className="input" type="password" placeholder="Şifre (mevcutsa boş bırakabilirsiniz)" value={form.smtpPass || ''} onChange={update('smtpPass')} />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div>
                <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>Gönderen Adı</label>
                <input className="input" placeholder="koleksiyon.me" value={form.smtpFromName || ''} onChange={update('smtpFromName')} />
              </div>
              <div>
                <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>Gönderen E-posta</label>
                <input className="input" placeholder="info@koleksiyon.me" value={form.smtpFromEmail || ''} onChange={update('smtpFromEmail')} />
              </div>
            </div>
          </div>

        </div>

        <div style={{ marginTop: 24, display: 'flex', justifyContent: 'flex-end' }}>
          <button className="btn" type="submit" style={{ padding: '12px 32px', fontSize: 16, fontWeight: 600 }}>
            💾 Tüm Değişiklikleri Kaydet
          </button>
        </div>
      </form>
    </div>
  )
}
