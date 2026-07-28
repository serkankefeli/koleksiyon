import { useEffect, useState } from 'react'

// product.attributes: [{key,label}], variants: [{id, attributeValues, price, compareAtPrice, stock}]
export default function VariantPicker({ attributes = [], variants = [], onChange }) {
  const [selected, setSelected] = useState(() => variants[0]?.attributeValues || {})

  useEffect(() => {
    const match = variants.find(v => attributes.every(a => v.attributeValues[a.key] === selected[a.key]))
    onChange?.(match || null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(selected), variants])

  if (!attributes.length) return null

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {attributes.map(attr => {
        const values = [...new Set(variants.map(v => v.attributeValues[attr.key]).filter(v => v != null))]
        return (
          <div key={attr.key}>
            <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>{attr.label || attr.key}</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {values.map(value => {
                const candidate = { ...selected, [attr.key]: value }
                const matching = variants.filter(v => attributes.every(a =>
                  candidate[a.key] === undefined || v.attributeValues[a.key] === candidate[a.key]
                ))
                const available = matching.some(v => v.stock > 0)
                const isSelected = selected[attr.key] === value

                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setSelected(prev => ({ ...prev, [attr.key]: value }))}
                    style={{
                      padding: '8px 14px', borderRadius: 8, fontSize: 14,
                      border: isSelected ? '2px solid var(--brand)' : '1px solid var(--border)',
                      background: isSelected ? '#fdf2e9' : available ? '#fff' : '#f1f1ef',
                      color: available ? 'var(--text)' : 'var(--text-muted)',
                      textDecoration: available ? 'none' : 'line-through',
                      cursor: 'pointer',
                    }}
                  >
                    {value}
                  </button>
                )
              })}
            </div>
          </div>
        )
      })}
    </div>
  )
}
