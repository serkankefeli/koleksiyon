import { useState } from 'react'

export default function ImgOrEmoji({ src, alt = '', emoji = '📿', className = '', style = {} }) {
  const [failed, setFailed] = useState(!src)

  if (failed) {
    return (
      <div
        className={className}
        style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '2.5rem', background: '#f1e9dd', ...style }}
      >
        {emoji}
      </div>
    )
  }

  return (
    <img
      src={src}
      alt={alt}
      className={className}
      style={{ objectFit: 'cover', ...style }}
      onError={() => setFailed(true)}
    />
  )
}
