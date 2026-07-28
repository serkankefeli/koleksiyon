const express = require('express');
const router = express.Router();
const pool = require('../db');
const { authenticate, requireAdmin } = require('../middleware/auth');
const sanitizeLegalHtml = require('../utils/sanitizeLegalHtml');

const VALID_SLUGS = [
  'mesafeli-satis-sozlesmesi',
  'kvkk',
  'gizlilik-politikasi',
  'iade-teslimat',
  'hakkimizda'
];

async function readAllContracts() {
  const { rows } = await pool.query("SELECT value FROM app_config WHERE key='contracts'");
  const contracts = rows[0]?.value || {};
  return Object.fromEntries(Object.entries(contracts).map(([slug, content]) => [slug, sanitizeLegalHtml(content)]));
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
