const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const pool = require('../db');
const { authenticate, requireAdmin } = require('../middleware/auth');

const SECRET_KEYS = ['iyzicoSecretKey', 'smtpPass', 'netgsmPassword'];
const PUBLIC_KEYS = [
  'navbarColor', 'buttonColor', 'whatsappNumber', 'siteLogo',
  'companyName', 'companyAddress', 'companyPhone', 'companyEmail', 'companyTaxId',
  'defaultCarrier', 'freeShippingThreshold', 'shippingAccountCode',
  'netgsmUsercode', 'netgsmHeader', 'netgsmEnabled',
];

// Multer Setup for Logo Uploads
const logoUploadDir = path.join(__dirname, '../uploads/logo');
if (!fs.existsSync(logoUploadDir)) fs.mkdirSync(logoUploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, logoUploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.png';
    cb(null, `site-logo-${Date.now()}${ext}`);
  },
});

const uploadLogo = multer({
  storage,
  limits: { fileSize: 3 * 1024 * 1024 }, // 3 MB max
  fileFilter: (req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml', 'image/gif'];
    if (allowed.includes(file.mimetype.toLowerCase())) cb(null, true);
    else cb(new Error('Yalnızca JPG, PNG, WEBP, SVG veya GIF formatında logo yüklenebilir.'));
  },
});

async function readSettings() {
  const { rows } = await pool.query("SELECT value FROM app_config WHERE key='settings'");
  return rows[0]?.value || {};
}

// GET /api/settings/public — misafir ziyaretçiler için: sadece güvenli/görsel alanlar (giriş gerekmez)
router.get('/public', async (req, res) => {
  try {
    const settings = await readSettings();
    const publicSettings = {};
    PUBLIC_KEYS.forEach(k => { publicSettings[k] = settings[k] ?? null; });
    res.json(publicSettings);
  } catch (err) {
    console.error('Public settings GET error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

router.use(authenticate, requireAdmin);

// GET /api/settings — admin panelde göster (gizli alanlar maskelenir)
router.get('/', async (req, res) => {
  try {
    const settings = await readSettings();
    const masked = { ...settings };
    SECRET_KEYS.forEach(k => {
      masked[k] = settings[k] ? '••••••••' : '';
    });
    res.json(masked);
  } catch (err) {
    console.error('Settings GET error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

// POST /api/settings/logo — Logo görseli yükleme (Admin yetkili)
router.post('/logo', uploadLogo.single('logo'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'Lütfen bir logo görseli seçin.' });
    }
    const logoUrl = `/uploads/logo/${req.file.filename}`;
    const current = await readSettings();
    const merged = { ...current, siteLogo: logoUrl };

    await pool.query(
      `INSERT INTO app_config (key, value, updated_at) VALUES ('settings', $1::jsonb, NOW())
       ON CONFLICT (key) DO UPDATE SET value=$1::jsonb, updated_at=NOW()`,
      [JSON.stringify(merged)]
    );

    res.json({ success: true, siteLogo: logoUrl });
  } catch (err) {
    console.error('Logo upload error:', err.message);
    res.status(500).json({ message: err.message || 'Logo yüklenirken hata oluştu.' });
  }
});

// PUT /api/settings — kısmi güncelle (boş bırakılan gizli alan mevcut değeri korur)
router.put('/', async (req, res) => {
  try {
    const current = await readSettings();
    const updates = { ...req.body };

    SECRET_KEYS.forEach(k => {
      if (updates[k] === '' || updates[k] === '••••••••' || updates[k] === undefined) {
        delete updates[k];
      }
    });

    const merged = { ...current, ...updates };
    await pool.query(
      `INSERT INTO app_config (key, value, updated_at) VALUES ('settings', $1::jsonb, NOW())
       ON CONFLICT (key) DO UPDATE SET value=$1::jsonb, updated_at=NOW()`,
      [JSON.stringify(merged)]
    );

    const masked = { ...merged };
    SECRET_KEYS.forEach(k => { masked[k] = merged[k] ? '••••••••' : ''; });
    res.json(masked);
  } catch (err) {
    console.error('Settings PUT error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

module.exports = router;
