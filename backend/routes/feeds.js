const express = require('express');
const router = express.Router();
const pool = require('../db');

function escapeXml(unsafe) {
  if (!unsafe) return '';
  return String(unsafe)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

async function getFeedProducts() {
  const query = `
    SELECT
      p.id AS product_id, p.name AS product_name, p.slug AS product_slug, p.description,
      c.name AS category_name,
      pv.id AS variant_id, pv.sku, pv.price, pv.compare_at_price, pv.stock, pv.attribute_values,
      (
        SELECT url FROM product_images
        WHERE product_id = p.id AND (variant_id IS NULL OR variant_id = pv.id)
        ORDER BY is_primary DESC, sort_order ASC LIMIT 1
      ) AS image_url
    FROM products p
    JOIN product_variants pv ON pv.product_id = p.id
    LEFT JOIN categories c ON c.id = p.category_id
    WHERE p.active = true AND pv.active = true
    ORDER BY p.sort_order ASC, pv.sort_order ASC
  `;
  const { rows } = await pool.query(query);
  return rows;
}

// GET /api/feeds/google.xml — Google Merchant Center / Shopping XML Feed
router.get('/google.xml', async (req, res) => {
  try {
    const products = await getFeedProducts();
    const siteUrl = process.env.SITE_URL || 'https://koleksiyon.me';

    let xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
  <channel>
    <title>koleksiyon.me — Tesbih, Tablo ve Hobi Ürünleri</title>
    <link>${siteUrl}</link>
    <description>El Yapımı Tesbih, Özgün Tablo ve Hobi Ürünleri Koleksiyonu</description>
`;

    for (const item of products) {
      const fullUrl = `${siteUrl}/urun/${item.product_slug}`;
      const imgUrl = item.image_url ? (item.image_url.startsWith('http') ? item.image_url : `${siteUrl}${item.image_url}`) : `${siteUrl}/placeholder.png`;
      const isAvailable = item.stock > 0 ? 'in_stock' : 'out_of_stock';
      const variantAttrs = Object.values(item.attribute_values || {}).join(' - ');
      const title = variantAttrs ? `${item.product_name} (${variantAttrs})` : item.product_name;

      xml += `    <item>
      <g:id>${escapeXml(item.sku || item.variant_id)}</g:id>
      <g:title>${escapeXml(title)}</g:title>
      <g:description>${escapeXml(item.description || item.product_name)}</g:description>
      <g:link>${escapeXml(fullUrl)}</g:link>
      <g:image_link>${escapeXml(imgUrl)}</g:image_link>
      <g:condition>new</g:condition>
      <g:availability>${isAvailable}</g:availability>
      <g:price>${Number(item.price).toFixed(2)} TRY</g:price>
      <g:brand>koleksiyon.me</g:brand>
      <g:product_type>${escapeXml(item.category_name || 'Koleksiyon')}</g:product_type>
    </item>
`;
    }

    xml += `  </channel>
</rss>`;

    res.header('Content-Type', 'application/xml; charset=utf-8');
    res.send(xml);
  } catch (err) {
    console.error('Google XML Feed error:', err.message);
    res.status(500).send('<error>Feed üretilemedi</error>');
  }
});

// GET /api/feeds/trendyol.xml — Trendyol / Pazaryeri XML Feed
router.get('/trendyol.xml', async (req, res) => {
  try {
    const products = await getFeedProducts();
    const siteUrl = process.env.SITE_URL || 'https://koleksiyon.me';

    let xml = `<?xml version="1.0" encoding="UTF-8"?>
<products>
`;

    for (const item of products) {
      const fullUrl = `${siteUrl}/urun/${item.product_slug}`;
      const imgUrl = item.image_url ? (item.image_url.startsWith('http') ? item.image_url : `${siteUrl}${item.image_url}`) : '';
      const variantAttrs = Object.values(item.attribute_values || {}).join(' / ');
      const title = variantAttrs ? `${item.product_name} ${variantAttrs}` : item.product_name;

      xml += `  <product>
    <id>${escapeXml(item.variant_id)}</id>
    <barcode>${escapeXml(item.sku || item.variant_id)}</barcode>
    <title>${escapeXml(title)}</title>
    <category>${escapeXml(item.category_name || 'Koleksiyon')}</category>
    <description>${escapeXml(item.description || item.product_name)}</description>
    <price>${Number(item.price).toFixed(2)}</price>
    <list_price>${Number(item.compare_at_price || item.price).toFixed(2)}</list_price>
    <stock>${item.stock}</stock>
    <url>${escapeXml(fullUrl)}</url>
    <images>
      <image>${escapeXml(imgUrl)}</image>
    </images>
  </product>
`;
    }

    xml += `</products>`;

    res.header('Content-Type', 'application/xml; charset=utf-8');
    res.send(xml);
  } catch (err) {
    console.error('Trendyol XML Feed error:', err.message);
    res.status(500).send('<error>Feed üretilemedi</error>');
  }
});

module.exports = router;
