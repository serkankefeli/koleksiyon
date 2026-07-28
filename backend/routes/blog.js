const express = require('express');
const router = express.Router();
const pool = require('../db');
const { authenticate, requireAdmin } = require('../middleware/auth');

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
    published: row.published,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
  if (includeContent) post.content = row.content;
  else post.excerpt = String(row.content || '').replace(/\s+/g, ' ').trim().slice(0, 220);
  return post;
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
  const title = String(req.body.title || '').trim();
  const content = String(req.body.content || '').trim();
  const slug = slugify(req.body.slug || title);
  if (!title || !slug || content.length < 20) {
    return res.status(400).json({ message: 'Başlık, geçerli slug ve en az 20 karakter içerik gereklidir.' });
  }

  try {
    const { rows } = await pool.query(
      `INSERT INTO blog_posts (title, slug, content, cover_image, published)
       VALUES ($1,$2,$3,$4,$5)
       RETURNING *`,
      [title, slug, content, String(req.body.coverImage || '').trim() || null, !!req.body.published]
    );
    res.status(201).json(mapPost(rows[0]));
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ message: 'Bu blog adresi zaten kullanılıyor.' });
    console.error('Admin blog POST error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

router.put('/admin/:id', authenticate, requireAdmin, async (req, res) => {
  const title = String(req.body.title || '').trim();
  const content = String(req.body.content || '').trim();
  const slug = slugify(req.body.slug || title);
  if (!title || !slug || content.length < 20) {
    return res.status(400).json({ message: 'Başlık, geçerli slug ve en az 20 karakter içerik gereklidir.' });
  }

  try {
    const { rows } = await pool.query(
      `UPDATE blog_posts
       SET title=$2, slug=$3, content=$4, cover_image=$5, published=$6, updated_at=NOW()
       WHERE id=$1
       RETURNING *`,
      [req.params.id, title, slug, content, String(req.body.coverImage || '').trim() || null, !!req.body.published]
    );
    if (!rows.length) return res.status(404).json({ message: 'Yazı bulunamadı.' });
    res.json(mapPost(rows[0]));
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ message: 'Bu blog adresi zaten kullanılıyor.' });
    console.error('Admin blog PUT error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

router.delete('/admin/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const { rowCount } = await pool.query('DELETE FROM blog_posts WHERE id=$1', [req.params.id]);
    if (!rowCount) return res.status(404).json({ message: 'Yazı bulunamadı.' });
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
