const express = require('express');
const multer = require('multer');
const { randomUUID } = require('crypto');
const pool = require('../db');
const { authenticate, requireAdmin } = require('../middleware/auth');
const detectImageExtension = require('../utils/detectImageExtension');
const { storeMedia, deleteMedia, isManagedMediaUrl } = require('../services/mediaStorage');

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 6 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (allowed.includes(String(file.mimetype).toLowerCase())) cb(null, true);
    else cb(new Error('Slider görseli JPG, PNG veya WEBP formatında olmalıdır.'));
  },
});

const DEFAULTS = {
  enabled: true,
  pageTitle: 'Pazar Yeri',
  pageSubtitle: 'Koleksiyondan seçilen ürünleri, kampanyaları ve güncel duyuruları keşfedin.',
  sliderEnabled: true,
  autoPlay: true,
  slideInterval: 5000,
  slides: [],
  announcementBoardEnabled: true,
  announcementTitle: 'İlan Panosu',
  announcements: [],
  showcaseEnabled: true,
  showcaseTitle: 'Öne Çıkan Ürünler',
  featuredProductIds: [],
};

const text = (value, max = 200) => String(value ?? '').trim().slice(0, max);
const boolean = value => value === true;
const number = (value, fallback = 0) => Number.isFinite(Number(value)) ? Number(value) : fallback;

function safeLink(value) {
  const url = text(value, 500);
  if (!url) return '';
  if (url.startsWith('/') && !url.startsWith('//')) return url;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' ? parsed.toString() : '';
  } catch {
    return '';
  }
}

function safeImage(value) {
  const url = text(value, 500);
  if (isManagedMediaUrl(url, 'marketplace')) return url;
  return safeLink(url);
}

function safeDate(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function normalize(input = {}) {
  const slides = Array.isArray(input.slides) ? input.slides.slice(0, 10) : [];
  const announcements = Array.isArray(input.announcements) ? input.announcements.slice(0, 20) : [];
  const productIds = Array.isArray(input.featuredProductIds) ? input.featuredProductIds : [];
  return {
    enabled: input.enabled === undefined ? DEFAULTS.enabled : boolean(input.enabled),
    pageTitle: text(input.pageTitle || DEFAULTS.pageTitle, 100),
    pageSubtitle: text(input.pageSubtitle || DEFAULTS.pageSubtitle, 300),
    sliderEnabled: input.sliderEnabled === undefined ? DEFAULTS.sliderEnabled : boolean(input.sliderEnabled),
    autoPlay: input.autoPlay === undefined ? DEFAULTS.autoPlay : boolean(input.autoPlay),
    slideInterval: Math.min(15000, Math.max(2500, Math.round(number(input.slideInterval, DEFAULTS.slideInterval)))),
    slides: slides.map((slide, index) => ({
      id: text(slide.id, 80) || randomUUID(),
      title: text(slide.title, 100),
      subtitle: text(slide.subtitle, 250),
      imageUrl: safeImage(slide.imageUrl),
      buttonText: text(slide.buttonText, 40),
      buttonLink: safeLink(slide.buttonLink),
      active: slide.active === undefined ? true : boolean(slide.active),
      sortOrder: Math.round(number(slide.sortOrder, index)),
    })).filter(slide => slide.title || slide.imageUrl),
    announcementBoardEnabled: input.announcementBoardEnabled === undefined
      ? DEFAULTS.announcementBoardEnabled : boolean(input.announcementBoardEnabled),
    announcementTitle: text(input.announcementTitle || DEFAULTS.announcementTitle, 100),
    announcements: announcements.map((item, index) => ({
      id: text(item.id, 80) || randomUUID(),
      title: text(item.title, 120),
      content: text(item.content, 600),
      type: ['info', 'campaign', 'warning', 'success'].includes(item.type) ? item.type : 'info',
      linkText: text(item.linkText, 40),
      linkUrl: safeLink(item.linkUrl),
      startsAt: safeDate(item.startsAt),
      endsAt: safeDate(item.endsAt),
      active: item.active === undefined ? true : boolean(item.active),
      sortOrder: Math.round(number(item.sortOrder, index)),
    })).filter(item => item.title || item.content),
    showcaseEnabled: input.showcaseEnabled === undefined ? DEFAULTS.showcaseEnabled : boolean(input.showcaseEnabled),
    showcaseTitle: text(input.showcaseTitle || DEFAULTS.showcaseTitle, 100),
    featuredProductIds: [...new Set(productIds.map(id => text(id, 80)).filter(Boolean))].slice(0, 24),
  };
}

async function readConfig() {
  const { rows } = await pool.query("SELECT value FROM app_config WHERE key='marketplace'");
  return normalize({ ...DEFAULTS, ...(rows[0]?.value || {}) });
}

function isPublished(item, now = Date.now()) {
  if (!item.active) return false;
  if (item.startsAt && new Date(item.startsAt).getTime() > now) return false;
  if (item.endsAt && new Date(item.endsAt).getTime() < now) return false;
  return true;
}

router.get('/public', async (req, res) => {
  try {
    const config = await readConfig();
    res.json({
      ...config,
      slides: config.slides.filter(slide => slide.active).sort((a, b) => a.sortOrder - b.sortOrder),
      announcements: config.announcements.filter(item => isPublished(item)).sort((a, b) => a.sortOrder - b.sortOrder),
    });
  } catch (error) {
    console.error('Marketplace public GET error:', error.message);
    res.status(500).json({ message: 'Pazar Yeri içeriği yüklenemedi.' });
  }
});

router.use(authenticate, requireAdmin);

router.get('/admin', async (req, res) => {
  try {
    res.json(await readConfig());
  } catch (error) {
    console.error('Marketplace admin GET error:', error.message);
    res.status(500).json({ message: 'Pazar Yeri ayarları yüklenemedi.' });
  }
});

router.put('/admin', async (req, res) => {
  try {
    const config = normalize(req.body);
    await pool.query(
      `INSERT INTO app_config (key, value, updated_at) VALUES ('marketplace', $1::jsonb, NOW())
       ON CONFLICT (key) DO UPDATE SET value=$1::jsonb, updated_at=NOW()`,
      [JSON.stringify(config)]
    );
    res.json(config);
  } catch (error) {
    console.error('Marketplace admin PUT error:', error.message);
    res.status(500).json({ message: 'Pazar Yeri ayarları kaydedilemedi.' });
  }
});

router.post('/admin/media', upload.single('image'), async (req, res) => {
  let stored = null;
  try {
    if (!req.file) return res.status(400).json({ message: 'Lütfen bir görsel seçin.' });
    const extension = detectImageExtension(req.file.buffer);
    if (!extension) return res.status(400).json({ message: 'Dosya içeriği geçerli bir görsel değil.' });
    const contentTypes = { '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
    stored = await storeMedia({
      buffer: req.file.buffer,
      category: 'marketplace',
      extension,
      contentType: contentTypes[extension],
      filenamePrefix: 'slide',
    });
    res.json({ url: stored.url });
  } catch (error) {
    if (stored) await deleteMedia(stored.url).catch(() => {});
    console.error('Marketplace media upload error:', error.message);
    res.status(500).json({ message: 'Görsel yüklenemedi.' });
  }
});

module.exports = router;
module.exports._test = { normalize, safeLink, isPublished };
