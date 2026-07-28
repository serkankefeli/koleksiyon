import { Helmet } from 'react-helmet-async'

export default function Seo({ title, description, image, type = 'website' }) {
  const fullTitle = title ? `${title} | koleksiyon.me` : 'koleksiyon.me — Tesbih Koleksiyonu'
  const desc = description || 'Kehribar, oltu taşı ve daha fazlası — doğal taş ve el yapımı tesbih koleksiyonu.'

  return (
    <Helmet>
      <title>{fullTitle}</title>
      <meta name="description" content={desc} />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={desc} />
      <meta property="og:type" content={type} />
      <meta property="og:site_name" content="koleksiyon.me" />
      {image && <meta property="og:image" content={image} />}
      <meta name="twitter:card" content={image ? 'summary_large_image' : 'summary'} />
    </Helmet>
  )
}
