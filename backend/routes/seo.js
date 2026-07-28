const express = require('express');
const router = express.Router();
const pool = require('../db');

const STATIC_PAGES = ['', 'urunler', 'hakkimizda', 'iletisim', 'gizlilik-politikasi', 'mesafeli-satis-sozlesmesi', 'kvkk-aydinlatma-metni', 'iade-ve-teslimat', 'blog'];

router.get('/robots.txt', (req, res) => {
  const siteUrl = process.env.SITE_URL || 'https://koleksiyon.me';
  res.type('text/plain').send(
    `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /hesap\n\nSitemap: ${siteUrl}/sitemap.xml\n`
  );
});

router.get('/sitemap.xml', async (req, res) => {
  try {
    const siteUrl = process.env.SITE_URL || 'https://koleksiyon.me';
    const { rows: products } = await pool.query("SELECT slug, updated_at FROM products WHERE active=true");
    const { rows: posts } = await pool.query("SELECT slug, updated_at FROM blog_posts WHERE published=true").catch(() => ({ rows: [] }));

    const urls = [
      ...STATIC_PAGES.map(p => `  <url><loc>${siteUrl}/${p}</loc></url>`),
      ...products.map(p => `  <url><loc>${siteUrl}/urun/${p.slug}</loc><lastmod>${new Date(p.updated_at).toISOString()}</lastmod></url>`),
      ...posts.map(p => `  <url><loc>${siteUrl}/blog/${p.slug}</loc><lastmod>${new Date(p.updated_at).toISOString()}</lastmod></url>`),
    ];

    res.type('application/xml').send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`
    );
  } catch (err) {
    console.error('Sitemap error:', err.message);
    res.status(500).type('text/plain').send('Sitemap oluşturulamadı.');
  }
});

module.exports = router;
