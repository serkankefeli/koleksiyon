const express = require('express');
const multer = require('multer');
const router = express.Router();
const pool = require('../db');
const { authenticate, requireAdmin } = require('../middleware/auth');
const detectImageExtension = require('../utils/detectImageExtension');
const { storeMedia, deleteMedia, isManagedMediaUrl } = require('../services/mediaStorage');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 6 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (allowed.includes(String(file.mimetype).toLowerCase())) cb(null, true);
    else cb(new Error('Kapak görseli JPG, PNG veya WEBP formatında olmalıdır.'));
  },
});

const text = (value, max) => String(value || '').trim().slice(0, max);

function safeCoverImage(value) {
  const url = text(value, 500);
  if (!url) return null;
  if (isManagedMediaUrl(url, 'blog')) return url;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function slugify(value) {
  return String(value || '')
    .trim()
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 160);
}

function mapPost(row, includeContent = true) {
  const post = {
    id: row.id,
    title: row.title,
    slug: row.slug,
    coverImage: row.cover_image,
    excerpt: row.excerpt || String(row.content || '').replace(/[#*_>\-\n]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 220),
    category: row.category || 'Koleksiyon',
    authorName: row.author_name || 'koleksiyon.me',
    seoTitle: row.seo_title || '',
    seoDescription: row.seo_description || '',
    published: row.published,
    publishedAt: row.published_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
  if (includeContent) post.content = row.content;
  return post;
}

function normalizePost(body = {}) {
  const title = text(body.title, 160);
  const content = text(body.content, 50000);
  return {
    title,
    slug: slugify(body.slug || title),
    content,
    excerpt: text(body.excerpt, 320),
    category: text(body.category, 80) || 'Koleksiyon',
    authorName: text(body.authorName, 100) || 'koleksiyon.me',
    coverImage: safeCoverImage(body.coverImage),
    seoTitle: text(body.seoTitle, 160),
    seoDescription: text(body.seoDescription, 320),
    published: body.published === true,
  };
}

router.get('/', async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT * FROM blog_posts
       WHERE published=true
       ORDER BY updated_at DESC`
    );
    res.json(rows.map(row => mapPost(row, false)));
  } catch (err) {
    console.error('Public blog GET error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

router.get('/admin/all', authenticate, requireAdmin, async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM blog_posts ORDER BY updated_at DESC');
    res.json(rows.map(row => mapPost(row, true)));
  } catch (err) {
    console.error('Admin blog GET error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

router.post('/admin', authenticate, requireAdmin, async (req, res) => {
  const post = normalizePost(req.body);
  if (!post.title || !post.slug || post.content.length < 20) {
    return res.status(400).json({ message: 'Başlık, geçerli slug ve en az 20 karakter içerik gereklidir.' });
  }

  try {
    const { rows } = await pool.query(
      `INSERT INTO blog_posts
       (title, slug, content, excerpt, category, author_name, cover_image, seo_title, seo_description, published, published_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,CASE WHEN $10 THEN NOW() ELSE NULL END)
       RETURNING *`,
      [post.title, post.slug, post.content, post.excerpt, post.category, post.authorName, post.coverImage, post.seoTitle, post.seoDescription, post.published]
    );
    res.status(201).json(mapPost(rows[0]));
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ message: 'Bu blog adresi zaten kullanılıyor.' });
    console.error('Admin blog POST error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

router.put('/admin/:id', authenticate, requireAdmin, async (req, res) => {
  const post = normalizePost(req.body);
  if (!post.title || !post.slug || post.content.length < 20) {
    return res.status(400).json({ message: 'Başlık, geçerli slug ve en az 20 karakter içerik gereklidir.' });
  }

  try {
    const { rows } = await pool.query(
      `UPDATE blog_posts
       SET title=$2, slug=$3, content=$4, excerpt=$5, category=$6, author_name=$7,
           cover_image=$8, seo_title=$9, seo_description=$10, published=$11,
           published_at=CASE WHEN $11 AND published_at IS NULL THEN NOW() WHEN NOT $11 THEN NULL ELSE published_at END,
           updated_at=NOW()
       WHERE id=$1
       RETURNING *`,
      [req.params.id, post.title, post.slug, post.content, post.excerpt, post.category, post.authorName, post.coverImage, post.seoTitle, post.seoDescription, post.published]
    );
    if (!rows.length) return res.status(404).json({ message: 'Yazı bulunamadı.' });
    res.json(mapPost(rows[0]));
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ message: 'Bu blog adresi zaten kullanılıyor.' });
    console.error('Admin blog PUT error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

router.post('/admin/media', authenticate, requireAdmin, upload.single('image'), async (req, res) => {
  let stored = null;
  try {
    if (!req.file) return res.status(400).json({ message: 'Lütfen bir kapak görseli seçin.' });
    const extension = detectImageExtension(req.file.buffer);
    if (!extension) return res.status(400).json({ message: 'Dosya içeriği geçerli bir görsel değil.' });
    const contentTypes = { '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
    stored = await storeMedia({
      buffer: req.file.buffer,
      category: 'blog',
      extension,
      contentType: contentTypes[extension],
      filenamePrefix: 'cover',
    });
    res.json({ url: stored.url });
  } catch (err) {
    if (stored) await deleteMedia(stored.url).catch(() => {});
    console.error('Admin blog media error:', err.message);
    res.status(500).json({ message: 'Kapak görseli yüklenemedi.' });
  }
});

router.delete('/admin/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const { rows } = await pool.query('DELETE FROM blog_posts WHERE id=$1 RETURNING cover_image', [req.params.id]);
    if (!rows.length) return res.status(404).json({ message: 'Yazı bulunamadı.' });
    await deleteMedia(rows[0].cover_image).catch(error => {
      console.error('Deleted blog cover cleanup error:', error.message);
    });
    res.json({ message: 'Yazı silindi.' });
  } catch (err) {
    console.error('Admin blog DELETE error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

router.get('/:slug', async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT * FROM blog_posts WHERE slug=$1 AND published=true',
      [req.params.slug]
    );
    if (!rows.length) return res.status(404).json({ message: 'Yazı bulunamadı.' });
    res.json(mapPost(rows[0]));
  } catch (err) {
    console.error('Public blog detail error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

module.exports = router;
module.exports.slugify = slugify;
