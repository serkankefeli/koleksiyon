import { createContext, useEffect, useState } from 'react'
import api from '../api/axios'

export const PublicSettingsContext = createContext(null)

// Tek bir marka rengi seçildiğinde .btn'in default/hover/active tonlarını üretir
function shade(hex, percent) {
  const n = parseInt(hex.replace('#', ''), 16)
  const amt = Math.round(2.55 * percent)
  const r = Math.min(255, Math.max(0, (n >> 16) + amt))
  const g = Math.min(255, Math.max(0, ((n >> 8) & 0xff) + amt))
  const b = Math.min(255, Math.max(0, (n & 0xff) + amt))
  return `#${(1 << 24 | r << 16 | g << 8 | b).toString(16).slice(1)}`
}

export function PublicSettingsProvider({ children }) {
  const [settings, setSettings] = useState({})

  useEffect(() => {
    api.get('/settings/public').then(r => setSettings(r.data || {})).catch(() => {})
  }, [])

  useEffect(() => {
    const color = settings.buttonColor
    if (color && /^#[0-9a-fA-F]{6}$/.test(color)) {
      const root = document.documentElement.style
      root.setProperty('--brand', color)
      root.setProperty('--brand-400', shade(color, 10))
      root.setProperty('--brand-500', color)
      root.setProperty('--brand-600', shade(color, -12))
      root.setProperty('--brand-700', shade(color, -24))
    }
  }, [settings.buttonColor])

  return (
    <PublicSettingsContext.Provider value={settings}>
      {children}
    </PublicSettingsContext.Provider>
  )
}
