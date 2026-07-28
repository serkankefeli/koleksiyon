export default function StarRating({ value = 0, onChange, readOnly = false, size = 16 }) {
  const stars = [1, 2, 3, 4, 5]
  const rounded = Math.round(value)

  return (
    <div style={{ display: 'inline-flex', gap: 2 }}>
      {stars.map(n => (
        <span
          key={n}
          onClick={() => !readOnly && onChange?.(n)}
          style={{
            fontSize: size, lineHeight: 1, cursor: readOnly ? 'default' : 'pointer',
            color: n <= rounded ? 'var(--brand-400, #cf6f3a)' : 'var(--gray-300, #d6ccbd)',
          }}
        >
          ★
        </span>
      ))}
    </div>
  )
}
