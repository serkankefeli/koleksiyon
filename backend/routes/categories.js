const express = require('express');
const router = express.Router();
const { authenticate, requireAdmin } = require('../middleware/auth');
const pool = require('../db');

function slugify(name) {
  return name
    .toLowerCase()
    .replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u')
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '') + '-' + Date.now();
}

function mapCategory(r) {
  return {
    id: r.id, name: r.name, slug: r.slug, parentId: r.parent_id,
    level: r.level, icon: r.icon, order: r.sort_order, active: r.active,
  };
}

// Public — vitrin kategori ağacını çeker
router.get('/', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM categories ORDER BY sort_order ASC, name ASC');
    res.json(rows.map(mapCategory));
  } catch (err) {
    console.error('Categories GET error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

router.post('/', authenticate, requireAdmin, async (req, res) => {
  try {
    const { name, icon, order, parentId } = req.body;
    if (!name) return res.status(400).json({ message: 'Kategori adı zorunludur.' });

    let level = 1;
    let resolvedParentId = parentId || null;

    if (parentId) {
      const { rows: parentRows } = await pool.query('SELECT * FROM categories WHERE id=$1', [parentId]);
      if (parentRows.length === 0) return res.status(404).json({ message: 'Üst kategori bulunamadı.' });
      if (parentRows[0].level >= 3) return res.status(400).json({ message: 'Maksimum 3 seviye desteklenmektedir.' });
      level = parentRows[0].level + 1;
    }

    const { rows: maxRows } = await pool.query(
      'SELECT COALESCE(MAX(sort_order), 0)::int AS max FROM categories WHERE parent_id IS NOT DISTINCT FROM $1',
      [resolvedParentId]
    );
    const sortOrder = order ?? maxRows[0].max + 1;

    const { rows: inserted } = await pool.query(
      `INSERT INTO categories (name, slug, parent_id, level, icon, sort_order, active)
       VALUES ($1,$2,$3,$4,$5,$6,true) RETURNING *`,
      [name, slugify(name), resolvedParentId, level, icon || 'fa-folder', sortOrder]
    );

    res.status(201).json(mapCategory(inserted[0]));
  } catch (err) {
    console.error('Categories POST error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

// Bir üst kategorinin (ya da ana seviyenin) alt kategorilerini sıralar:
// { parentId: string | null, categoryIds: [...] } — o seviyedeki tüm kategoriler, istenen sırada.
router.put('/order', authenticate, requireAdmin, async (req, res) => {
  const parentId = req.body?.parentId || null;
  const ids = req.body?.categoryIds;
  if ((parentId !== null && typeof parentId !== 'string') || !Array.isArray(ids) || !ids.length || ids.length > 1000 ||
      !ids.every(id => typeof id === 'string' && id.length > 0 && id.length <= 64) || new Set(ids).size !== ids.length) {
    return res.status(400).json({ message: 'Geçersiz sıralama listesi.' });
  }
  let client;
  try {
    client = await pool.connect();
    await client.query('BEGIN');
    const { rows } = await client.query(
      'SELECT id FROM categories WHERE parent_id IS NOT DISTINCT FROM $1',
      [parentId]
    );
    const siblings = new Set(rows.map(row => row.id));
    if (rows.length !== ids.length || !ids.every(id => siblings.has(id))) {
      await client.query('ROLLBACK');
      return res.status(400).json({ message: 'Liste bu seviyedeki tüm kategorileri içermelidir. Sayfayı yenileyip tekrar deneyin.' });
    }
    await client.query(
      `UPDATE categories c SET sort_order = o.position
         FROM unnest($1::text[]) WITH ORDINALITY AS o(id, position)
        WHERE c.id = o.id`,
      [ids]
    );
    await client.query('COMMIT');
    res.json({ message: 'Kategori sırası kaydedildi.' });
  } catch (err) {
    if (client) await client.query('ROLLBACK').catch(() => {});
    console.error('Category order error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  } finally {
    client?.release();
  }
});

router.put('/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const { rows: existing } = await pool.query('SELECT * FROM categories WHERE id=$1', [req.params.id]);
    if (existing.length === 0) return res.status(404).json({ message: 'Kategori bulunamadı.' });

    const { name, icon, order, parentId, active } = req.body;
    const sets = [];
    const vals = [];
    let idx = 1;

    if (name !== undefined)     { sets.push(`name=$${idx++}`);       vals.push(name); }
    if (icon !== undefined)     { sets.push(`icon=$${idx++}`);       vals.push(icon); }
    if (order !== undefined)    { sets.push(`sort_order=$${idx++}`); vals.push(order); }
    if (parentId !== undefined) { sets.push(`parent_id=$${idx++}`);  vals.push(parentId || null); }
    if (active !== undefined)   { sets.push(`active=$${idx++}`);     vals.push(active); }
    if (name !== undefined)     { sets.push(`slug=$${idx++}`);       vals.push(slugify(name)); }

    if (sets.length === 0) return res.json(mapCategory(existing[0]));

    vals.push(req.params.id);
    const { rows: updated } = await pool.query(
      `UPDATE categories SET ${sets.join(', ')} WHERE id=$${idx} RETURNING *`,
      vals
    );
    res.json(mapCategory(updated[0]));
  } catch (err) {
    console.error('Categories PUT error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

router.delete('/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM categories WHERE id=$1', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ message: 'Kategori bulunamadı.' });

    const { rows: pRows } = await pool.query(
      "SELECT COUNT(*) AS cnt FROM products WHERE category_id=$1 AND active=true",
      [req.params.id]
    );
    const productCount = parseInt(pRows[0].cnt, 10);
    if (productCount > 0 && req.query.force !== 'true') {
      return res.status(400).json({
        message: `Bu kategoride ${productCount} aktif ürün var. Silerseniz bu ürünler kategorisiz kalacak.`,
        productCount, canForce: true,
      });
    }
    if (productCount > 0) {
      await pool.query('UPDATE products SET category_id = NULL WHERE category_id = $1', [req.params.id]);
    }

    const { rows: cRows } = await pool.query('SELECT COUNT(*) AS cnt FROM categories WHERE parent_id=$1', [req.params.id]);
    if (parseInt(cRows[0].cnt, 10) > 0)
      return res.status(400).json({ message: 'Alt kategorileri olan bir kategori silinemez. Önce alt kategorileri silin.' });

    await pool.query('DELETE FROM categories WHERE id=$1', [req.params.id]);
    res.json({ message: 'Silindi.' });
  } catch (err) {
    console.error('Categories DELETE error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

module.exports = router;
