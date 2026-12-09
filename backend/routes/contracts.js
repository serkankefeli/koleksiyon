const express = require('express');
const router = express.Router();
const pool = require('../db');
const { authenticate, requireAdmin } = require('../middleware/auth');
const sanitizeLegalHtml = require('../utils/sanitizeLegalHtml');

const DEFAULT_CONTENT = {
  hakkimizda: [
    '<p>koleksiyon.me; el yapımı tesbihleri, özgün tabloları ve hobi ürünlerini güvenli alışveriş deneyimiyle buluşturur.</p>',
    '<p>Her ürün; malzeme, işçilik ve özgünlük gözetilerek koleksiyona alınır.</p>',
  ].join(''),
  iletisim: '<p>Sorularınız için bize yazın; en kısa sürede dönüş yapalım.</p>',
  'gizlilik-politikasi': [
    '<p>Kişisel verileriniz yalnızca sipariş, destek ve yasal yükümlülüklerin yerine getirilmesi amacıyla işlenir.</p>',
    '<p>Ödeme kartı bilgileriniz mağazamızda tutulmaz; ödeme işlemleri güvenli ödeme altyapısında gerçekleştirilir.</p>',
  ].join(''),
  'mesafeli-satis-sozlesmesi': '<p>Mesafeli satış sözleşmesi metnini yönetim panelinden güncelleyebilirsiniz.</p>',
  'kvkk-aydinlatma-metni': [
    '<p>Kişisel verileriniz 6698 sayılı Kişisel Verilerin Korunması Kanunu kapsamında işlenir.</p>',
    '<p>Bilgi ve başvurularınız için iletişim formumuzu kullanabilirsiniz.</p>',
  ].join(''),
  'iade-ve-teslimat': [
    '<p>Siparişler ödeme onayından sonra hazırlanarak anlaşmalı kargo firmasına teslim edilir.</p>',
    '<p>İade taleplerinizi müşteri hesabınız veya iletişim kanallarımız üzerinden oluşturabilirsiniz.</p>',
  ].join(''),
};
const VALID_SLUGS = Object.keys(DEFAULT_CONTENT);

async function readAllContracts() {
  const { rows } = await pool.query("SELECT value FROM app_config WHERE key='contracts'");
  const stored = rows[0]?.value || {};
  const migrated = { ...stored };

  // Önceki sürümlerde kullanılan anahtarları veri kaybı olmadan yeni adreslere taşı.
  if (stored.kvkk && !stored['kvkk-aydinlatma-metni']) {
    migrated['kvkk-aydinlatma-metni'] = stored.kvkk;
  }
  if (stored['iade-teslimat'] && !stored['iade-ve-teslimat']) {
    migrated['iade-ve-teslimat'] = stored['iade-teslimat'];
  }

  return Object.fromEntries(VALID_SLUGS.map(slug => [
    slug,
    sanitizeLegalHtml(migrated[slug] ?? DEFAULT_CONTENT[slug]),
  ]));
}

// GET /api/contracts — Tüm dinamik sözleşmeleri al (Herkes erişebilir)
router.get('/', async (req, res) => {
  try {
    const contracts = await readAllContracts();
    res.json(contracts);
  } catch (err) {
    console.error('Contracts GET error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

// GET /api/contracts/:slug — Tek bir sözleşmeyi al (Herkes erişebilir)
router.get('/:slug', async (req, res) => {
  try {
    const { slug } = req.params;
    if (!VALID_SLUGS.includes(slug)) {
      return res.status(404).json({ message: 'Geçersiz sözleşme türü.' });
    }
    const contracts = await readAllContracts();
    const content = contracts[slug] || null;
    res.json({ slug, content });
  } catch (err) {
    console.error('Contract GET error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

// PUT /api/contracts/:slug — Sözleşmeyi güncelle (Yalnızca Admin)
router.put('/:slug', authenticate, requireAdmin, async (req, res) => {
  try {
    const { slug } = req.params;
    const { content } = req.body;

    if (!VALID_SLUGS.includes(slug)) {
      return res.status(400).json({ message: 'Geçersiz sözleşme türü.' });
    }

    const current = await readAllContracts();
    const updated = {
      ...current,
      [slug]: sanitizeLegalHtml(content)
    };

    await pool.query(
      `INSERT INTO app_config (key, value, updated_at) VALUES ('contracts', $1::jsonb, NOW())
       ON CONFLICT (key) DO UPDATE SET value=$1::jsonb, updated_at=NOW()`,
      [JSON.stringify(updated)]
    );

    res.json({ success: true, slug, content: updated[slug] });
  } catch (err) {
    console.error('Contract PUT error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

module.exports = router;
