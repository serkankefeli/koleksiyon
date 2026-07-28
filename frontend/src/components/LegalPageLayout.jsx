import { useEffect, useState } from 'react'
import api from '../api/axios'
import usePublicSettings from '../hooks/usePublicSettings'

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export default function LegalPageLayout({ title, slug, children }) {
  const settings = usePublicSettings()
  const [dynamicContent, setDynamicContent] = useState(null)
  const [loading, setLoading] = useState(!!slug)

  useEffect(() => {
    if (!slug) return
    api.get(`/contracts/${slug}`)
      .then(res => {
        if (res.data?.content && res.data.content.trim() !== '') {
          setDynamicContent(res.data.content)
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [slug])

  let formattedContent = dynamicContent
  if (formattedContent) {
    const replacements = {
      companyName: escapeHtml(settings.companyName || '[Firma Adı]'),
      companyAddress: escapeHtml(settings.companyAddress || '[Firma Adresi]'),
      companyPhone: escapeHtml(settings.companyPhone || '[Firma Telefonu]'),
      companyEmail: escapeHtml(settings.companyEmail || '[Firma E-postası]'),
      companyTaxId: escapeHtml(settings.companyTaxId || '[Vergi/TC No]')
    }

    Object.entries(replacements).forEach(([key, val]) => {
      const reg = new RegExp(`{{\\s*${key}\\s*}}`, 'g')
      formattedContent = formattedContent.replace(reg, val)
    })
  }

  return (
    <div style={{ maxWidth: 760, margin: '0 auto', paddingBottom: 40 }}>
      <h1 style={{ marginBottom: 'var(--space-6)' }}>{title}</h1>
      <div className="legal-content" style={{ color: 'var(--gray-700)', lineHeight: 1.75 }}>
        {loading ? (
          <p style={{ color: 'var(--text-muted)' }}>Yükleniyor...</p>
        ) : formattedContent ? (
          <div
            style={{ whiteSpace: 'pre-line' }}
            dangerouslySetInnerHTML={{ __html: formattedContent }}
          />
        ) : (
          children
        )}
      </div>
    </div>
  )
}
