const express = require('express');
const router = express.Router();
const multer = require('multer');
const pool = require('../db');
const { authenticate, requireAdmin } = require('../middleware/auth');
const detectImageExtension = require('../utils/detectImageExtension');
const sanitizeSvgLogo = require('../utils/sanitizeSvgLogo');
const { normalizeCarriers } = require('../services/shipping');
const { normalizeNavigationItems } = require('../services/navigation');
const { storeMedia, deleteMedia } = require('../services/mediaStorage');

const SECRET_KEYS = ['iyzicoSecretKey', 'smtpPass', 'netgsmPassword'];
const COLOR_KEYS = [
  'navbarColor', 'navbarTextColor', 'buttonColor', 'buttonTextColor',
  'bodyTextColor', 'headingColor', 'mutedTextColor', 'priceColor',
];
const PUBLIC_KEYS = [
  ...COLOR_KEYS, 'whatsappNumber', 'siteLogo',
  'companyName', 'companyAddress', 'companyPhone', 'companyEmail', 'companyTaxId',
  'defaultCarrier', 'freeShippingThreshold', 'navigationItems',
];
const EDITABLE_KEYS = [
  ...PUBLIC_KEYS,
  'maintenanceMode', 'shippingFee', 'shippingAccountCode', 'shippingCarriers', 'siteUrl',
  'iyzicoApiKey', 'iyzicoSecretKey', 'iyzicoMode',
  'netgsmUsercode', 'netgsmPassword', 'netgsmHeader', 'netgsmEnabled',
  'smtpHost', 'smtpPort', 'smtpSecure', 'smtpUser', 'smtpPass',
  'smtpFromName', 'smtpFromEmail', 'smtpEnabled',
];

// Multer Setup for Logo Uploads
const uploadLogo = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 3 * 1024 * 1024 }, // 3 MB max
  fileFilter: (req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml'];
    if (allowed.includes(file.mimetype.toLowerCase())) cb(null, true);
    else cb(new Error('Yalnızca JPG, PNG, WEBP veya SVG formatında logo yüklenebilir.'));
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
    publicSettings.navigationItems = normalizeNavigationItems(settings.navigationItems, {
      useDefaults: !Array.isArray(settings.navigationItems),
    });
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
    masked.shippingCarriers = normalizeCarriers(settings.shippingCarriers);
    masked.navigationItems = normalizeNavigationItems(settings.navigationItems, {
      useDefaults: !Array.isArray(settings.navigationItems),
    });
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
  let stored = null;
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'Lütfen bir logo görseli seçin.' });
    }
    const isSvg = req.file.mimetype.toLowerCase() === 'image/svg+xml';
    const safeBuffer = isSvg ? sanitizeSvgLogo(req.file.buffer) : req.file.buffer;
    const extension = isSvg && safeBuffer ? '.svg' : detectImageExtension(req.file.buffer);
    if (!extension || !safeBuffer) return res.status(400).json({ message: 'Logo dosyasının içeriği geçerli veya güvenli bir görsel değil.' });

    const contentTypes = {
      '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml',
    };
    stored = await storeMedia({
      buffer: safeBuffer,
      category: 'logo',
      extension,
      contentType: contentTypes[extension],
      filenamePrefix: 'site-logo',
    });
    const logoUrl = stored.url;
    const current = await readSettings();
    const merged = { ...current, siteLogo: logoUrl };

    await pool.query(
      `INSERT INTO app_config (key, value, updated_at) VALUES ('settings', $1::jsonb, NOW())
       ON CONFLICT (key) DO UPDATE SET value=$1::jsonb, updated_at=NOW()`,
      [JSON.stringify(merged)]
    );

    await deleteMedia(current.siteLogo).catch(error => {
      console.error('Previous logo cleanup error:', error.message);
    });
    stored = null;
    res.json({ success: true, siteLogo: logoUrl });
  } catch (err) {
    if (stored) await deleteMedia(stored.url).catch(() => {});
    console.error('Logo upload error:', err.message);
    res.status(500).json({ message: 'Logo yüklenirken hata oluştu.' });
  }
});

// PUT /api/settings — kısmi güncelle (boş bırakılan gizli alan mevcut değeri korur)
router.put('/', async (req, res) => {
  try {
    const current = await readSettings();
    const updates = {};
    EDITABLE_KEYS.forEach(key => {
      if (Object.prototype.hasOwnProperty.call(req.body, key)) updates[key] = req.body[key];
    });

    for (const key of COLOR_KEYS) {
      if (updates[key] !== undefined && updates[key] !== '' && !/^#[0-9a-fA-F]{6}$/.test(updates[key])) {
        return res.status(400).json({ message: `${key} geçerli bir HEX renk kodu olmalıdır.` });
      }
    }

    SECRET_KEYS.forEach(k => {
      if (updates[k] === '' || updates[k] === '••••••••' || updates[k] === undefined) {
        delete updates[k];
      }
    });

    const merged = { ...current, ...updates };
    if (Object.prototype.hasOwnProperty.call(updates, 'shippingCarriers')) {
      if (!Array.isArray(updates.shippingCarriers)) {
        return res.status(400).json({ message: 'Kargo firmaları geçerli bir liste olmalıdır.' });
      }
      merged.shippingCarriers = normalizeCarriers(updates.shippingCarriers);
      if (!merged.shippingCarriers.length) {
        return res.status(400).json({ message: 'En az bir geçerli kargo firması tanımlanmalıdır.' });
      }
    }
    if (Object.prototype.hasOwnProperty.call(updates, 'navigationItems')) {
      if (!Array.isArray(updates.navigationItems)) {
        return res.status(400).json({ message: 'Navbar bağlantıları geçerli bir liste olmalıdır.' });
      }
      merged.navigationItems = normalizeNavigationItems(updates.navigationItems, { useDefaults: false });
    }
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
