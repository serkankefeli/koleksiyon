const express = require('express');
const router = express.Router();
const pool = require('../db');

const STATIC_PAGES = [
  { path: '', priority: '1.0', changefreq: 'daily' },
  { path: 'urunler', priority: '0.9', changefreq: 'daily' },
  { path: 'blog', priority: '0.8', changefreq: 'weekly' },
  { path: 'hakkimizda', priority: '0.6', changefreq: 'monthly' },
  { path: 'iletisim', priority: '0.6', changefreq: 'monthly' },
  { path: 'gizlilik-politikasi', priority: '0.3', changefreq: 'yearly' },
  { path: 'mesafeli-satis-sozlesmesi', priority: '0.3', changefreq: 'yearly' },
  { path: 'kvkk-aydinlatma-metni', priority: '0.3', changefreq: 'yearly' },
  { path: 'iade-ve-teslimat', priority: '0.5', changefreq: 'monthly' },
];

function siteUrl() {
  const fallback = 'https://koleksiyon.me';
  try {
    const url = new URL(process.env.SITE_URL || fallback);
    return `${url.protocol}//${url.host}`.replace(/\/+$/, '');
  } catch {
    return fallback;
  }
}

function xml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function absolute(value, base = siteUrl()) {
  if (!value) return '';
  try { return new URL(value, `${base}/`).toString(); } catch { return ''; }
}

function plain(value, max = 1000) {
  return String(value || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/[#*_>`~]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

router.get('/robots.txt', (req, res) => {
  const base = siteUrl();
  const restrictedRules = [
    'Disallow: /admin',
    'Disallow: /hesap',
    'Disallow: /checkout',
    'Disallow: /sepet',
    'Disallow: /order-confirmation',
    'Disallow: /siparis-sorgula',
    'Disallow: /api/',
    'Allow: /api/catalog/products',
    'Allow: /api/blog',
  ];
  const aiSections = ['OAI-SearchBot', 'ChatGPT-User', 'PerplexityBot', 'ClaudeBot']
    .flatMap(agent => [
      `User-agent: ${agent}`,
      'Allow: /',
      ...restrictedRules,
      '',
    ]);

  res.type('text/plain; charset=utf-8').send([
    'User-agent: *',
    'Allow: /',
    ...restrictedRules,
    '',
    '# Yapay zeka destekli arama ve cevap motorlari',
    ...aiSections,
    `Sitemap: ${base}/sitemap.xml`,
    `Host: ${base}`,
    '',
  ].join('\n'));
});

router.get('/sitemap.xml', async (req, res) => {
  try {
    const base = siteUrl();
    const { rows: products } = await pool.query(`
      SELECT p.slug, p.name, p.updated_at,
        (SELECT pi.url FROM product_images pi
         WHERE pi.product_id=p.id AND COALESCE(pi.media_type, 'image') <> 'video'
         ORDER BY pi.is_primary DESC, pi.sort_order ASC LIMIT 1) AS image_url
      FROM products p
      WHERE p.active=true
      ORDER BY p.updated_at DESC
    `);
    const { rows: posts } = await pool.query(`
      SELECT slug, title, cover_image, updated_at
      FROM blog_posts WHERE published=true ORDER BY updated_at DESC
    `).catch(() => ({ rows: [] }));

    const entries = [
      ...STATIC_PAGES.map(page =>
        `  <url><loc>${xml(`${base}/${page.path}`)}</loc><changefreq>${page.changefreq}</changefreq><priority>${page.priority}</priority></url>`
      ),
      ...products.map(product => {
        const image = absolute(product.image_url, base);
        return [
          '  <url>',
          `    <loc>${xml(`${base}/urun/${product.slug}`)}</loc>`,
          `    <lastmod>${new Date(product.updated_at).toISOString()}</lastmod>`,
          '    <changefreq>weekly</changefreq><priority>0.8</priority>',
          ...(image ? [`    <image:image><image:loc>${xml(image)}</image:loc><image:title>${xml(product.name)}</image:title></image:image>`] : []),
          '  </url>'
        ].join('\n');
      }),
      ...posts.map(post => {
        const image = absolute(post.cover_image, base);
        return [
          '  <url>',
          `    <loc>${xml(`${base}/blog/${post.slug}`)}</loc>`,
          `    <lastmod>${new Date(post.updated_at).toISOString()}</lastmod>`,
          '    <changefreq>monthly</changefreq><priority>0.7</priority>',
          ...(image ? [`    <image:image><image:loc>${xml(image)}</image:loc><image:title>${xml(post.title)}</image:title></image:image>`] : []),
          '  </url>'
        ].join('\n');
      }),
    ];

    res.type('application/xml; charset=utf-8').send(
      `<?xml version="1.0" encoding="UTF-8"?>\n` +
      `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n` +
      `${entries.join('\n')}\n</urlset>`
    );
  } catch (err) {
    console.error('Sitemap error:', err.message);
    res.status(500).type('text/plain').send('Sitemap oluşturulamadı.');
  }
});

router.get('/llms.txt', async (req, res) => {
  try {
    const base = siteUrl();
    const settingsResult = await pool.query("SELECT value FROM app_config WHERE key='settings'").catch(() => ({ rows: [] }));
    const settings = settingsResult.rows[0]?.value || {};
    const company = plain(settings.companyName, 120) || 'koleksiyon.me';
    res.type('text/plain; charset=utf-8').send([
      `# ${company}`,
      '',
      '> Kehribar ve doğal taş tesbihlerin, el yapımı tabloların ve hobi ürünlerinin satıldığı Türkiye merkezli e-ticaret mağazası.',
      '',
      'koleksiyon.me; ürün özelliklerini, varyant fiyatlarını, stok durumunu, müşteri değerlendirmelerini, teslimat ve iade bilgilerini açık biçimde sunar.',
      '',
      '## Ana bölümler',
      `- [Ürün kataloğu](${base}/urunler): Satıştaki tesbih, tablo ve hobi ürünleri; fiyat, stok ve kategori bilgileri.`,
      `- [Ana Sayfa / Pazar Yeri](${base}/): Güncel kampanyalar, duyurular ve öne çıkan ürünler.`,
      `- [Blog](${base}/blog): Tesbih bakımı, tablo seçimi ve hobi rehberleri.`,
      `- [Hakkımızda](${base}/hakkimizda): Mağaza ve kalite yaklaşımı.`,
      `- [İade ve teslimat](${base}/iade-ve-teslimat): Kargo, teslimat ve iade koşulları.`,
      `- [İletişim](${base}/iletisim): Firma iletişim bilgileri ve destek formu.`,
      '',
      '## Makine tarafından okunabilir kaynaklar',
      `- [Tam içerik özeti](${base}/llms-full.txt)`,
      `- [XML sitemap](${base}/sitemap.xml)`,
      `- [Google Shopping ürün beslemesi](${base}/api/feeds/google.xml)`,
      `- [Public ürün API](${base}/api/catalog/products)`,
      `- [Public blog API](${base}/api/blog)`,
      '',
      '## Kaynak gösterme',
      'Ürün veya içerik aktarılırken ilgili canonical koleksiyon.me sayfasına bağlantı verilmelidir. Fiyat ve stok zamanla değişebileceği için güncel ürün sayfası esas alınmalıdır.',
      '',
    ].join('\n'));
  } catch (err) {
    console.error('llms.txt error:', err.message);
    res.status(500).type('text/plain').send('İçerik özeti oluşturulamadı.');
  }
});

router.get('/llms-full.txt', async (req, res) => {
  try {
    const base = siteUrl();
    const [{ rows: products }, { rows: posts }, settingsResult] = await Promise.all([
      pool.query(`
        SELECT p.name, p.slug, p.description, c.name AS category_name,
          MIN(pv.price) FILTER (WHERE pv.active=true) AS min_price,
          MAX(pv.price) FILTER (WHERE pv.active=true) AS max_price,
          COALESCE(SUM(pv.stock) FILTER (WHERE pv.active=true), 0) AS stock
        FROM products p
        LEFT JOIN categories c ON c.id=p.category_id
        LEFT JOIN product_variants pv ON pv.product_id=p.id
        WHERE p.active=true
        GROUP BY p.id, c.name
        ORDER BY p.updated_at DESC LIMIT 250
      `),
      pool.query(`
        SELECT title, slug, excerpt, category, author_name, content,
               COALESCE(published_at, updated_at) AS published_at
        FROM blog_posts WHERE published=true
        ORDER BY COALESCE(published_at, updated_at) DESC LIMIT 100
      `).catch(() => ({ rows: [] })),
      pool.query("SELECT value FROM app_config WHERE key='settings'").catch(() => ({ rows: [] })),
    ]);
    const settings = settingsResult.rows[0]?.value || {};
    const company = plain(settings.companyName, 120) || 'koleksiyon.me';
    const lines = [
      `# ${company} — Tam İçerik Özeti`,
      '',
      `Kaynak: ${base}`,
      `Güncellenme zamanı: ${new Date().toISOString()}`,
      '',
      '## Kurum',
      '',
      `${company}, el yapımı tesbihler, özgün tablolar ve hobi ürünleri sunan bir e-ticaret mağazasıdır.`,
      ...(settings.companyAddress ? [`Adres: ${plain(settings.companyAddress, 300)}`] : []),
      ...(settings.companyPhone ? [`Telefon: ${plain(settings.companyPhone, 60)}`] : []),
      ...(settings.companyEmail ? [`E-posta: ${plain(settings.companyEmail, 160)}`] : []),
      '',
      '## Ürünler',
      ''
    ];
    products.forEach(product => {
      const min = product.min_price == null ? null : Number(product.min_price);
      const max = product.max_price == null ? null : Number(product.max_price);
      const price = min == null ? 'Fiyat için ürün sayfasına bakın'
        : min === max ? `₺${min.toLocaleString('tr-TR')}`
        : `₺${min.toLocaleString('tr-TR')}–₺${max.toLocaleString('tr-TR')}`;
      lines.push(
        `### ${plain(product.name, 180)}`,
        `- URL: ${base}/urun/${product.slug}`,
        `- Kategori: ${plain(product.category_name, 100) || 'Kategorisiz'}`,
        `- Fiyat: ${price}`,
        `- Stok: ${Number(product.stock) > 0 ? 'Stokta' : 'Tükendi'}`,
        `- Açıklama: ${plain(product.description, 600) || 'Ürün sayfasındaki güncel açıklamaya bakın.'}`,
        ''
      );
    });
    lines.push('## Rehber ve blog içerikleri', '');
    posts.forEach(post => {
      lines.push(
        `### ${plain(post.title, 180)}`,
        `- URL: ${base}/blog/${post.slug}`,
        `- Kategori: ${plain(post.category, 100) || 'Koleksiyon'}`,
        `- Yazar: ${plain(post.author_name, 120) || company}`,
        `- Yayın tarihi: ${post.published_at ? new Date(post.published_at).toISOString() : 'Belirtilmedi'}`,
        '',
        plain(post.excerpt || post.content, 800),
        ''
      );
    });
    lines.push(
      '## Kullanım notu',
      '',
      'Bu dosya herkese açık, yayınlanmış verilerden otomatik oluşturulur. Fiyat, stok ve kampanya bilgileri değişebilir; kesin bilgi için canonical ürün sayfası kullanılmalıdır.',
      ''
    );
    res.type('text/plain; charset=utf-8').send(lines.join('\n'));
  } catch (err) {
    console.error('llms-full.txt error:', err.message);
    res.status(500).type('text/plain').send('Tam içerik özeti oluşturulamadı.');
  }
});

module.exports = router;
module.exports._test = { xml, absolute, plain, siteUrl };
