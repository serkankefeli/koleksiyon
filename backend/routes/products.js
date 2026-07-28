const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const { v4: uuidv4 } = require('uuid');
const { authenticate, requireAdmin } = require('../middleware/auth');
const pool = require('../db');
const { notifyStockAvailability } = require('../services/stockNotification');

function validateVariantInput(variant, partial = false) {
  if ((!partial || variant.sku !== undefined) && (typeof variant.sku !== 'string' || !variant.sku.trim() || variant.sku.length > 100)) {
    return 'Geçerli bir SKU girilmelidir.';
  }
  if ((!partial || variant.price !== undefined) && (typeof variant.price !== 'number' || !Number.isFinite(variant.price) || variant.price <= 0)) {
    return 'Fiyat sıfırdan büyük bir sayı olmalıdır.';
  }
  if (variant.compareAtPrice !== undefined && variant.compareAtPrice !== null &&
      (typeof variant.compareAtPrice !== 'number' || !Number.isFinite(variant.compareAtPrice) || variant.compareAtPrice < 0)) {
    return 'Karşılaştırma fiyatı geçersiz.';
  }
  if (variant.stock !== undefined && (typeof variant.stock !== 'number' || !Number.isInteger(variant.stock) || variant.stock < 0)) {
    return 'Stok sıfır veya pozitif bir tam sayı olmalıdır.';
  }
  return null;
}

function slugify(name) {
  return name
    .toLowerCase()
    .replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u')
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '') + '-' + Date.now();
}

// ─── Multer setup (çoklu ürün görseli yükleme) ────────────────────────────────
const uploadsDir = path.join(__dirname, '../uploads/products');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
const ALLOWED_MIMES = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    const ext = ALLOWED_MIMES[file.mimetype.toLowerCase()] || '.jpg';
    cb(null, `${req.params.id}-${uuidv4()}${ext}`);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 10 },
  fileFilter: (req, file, cb) => {
    const mime = file.mimetype.toLowerCase();
    const ext = path.extname(file.originalname).toLowerCase();
    if (ALLOWED_MIMES[mime] && Object.values(ALLOWED_MIMES).includes(ext)) cb(null, true);
    else cb(new Error('Sadece JPG/PNG/WEBP/GIF görseller yüklenebilir.'));
  },
});

// ─── Mapping helpers ───────────────────────────────────────────────────────────
function mapVariant(v) {
  if (!v) return null;
  return {
    id: v.id, productId: v.product_id, sku: v.sku,
    attributeValues: v.attribute_values || {},
    price: Number(v.price), compareAtPrice: v.compare_at_price != null ? Number(v.compare_at_price) : null,
    stock: v.stock, sortOrder: v.sort_order, active: v.active,
  };
}
function mapImage(i) {
  if (!i) return null;
  return { id: i.id, productId: i.product_id, variantId: i.variant_id, url: i.url, sortOrder: i.sort_order, isPrimary: i.is_primary };
}
function mapProduct(r) {
  return {
    id: r.id, categoryId: r.category_id, categoryName: r.category_name || null,
    name: r.name, slug: r.slug, description: r.description,
    attributes: r.attributes || [],
    featured: r.featured, isNew: r.is_new, isCampaign: r.is_campaign, active: r.active, sortOrder: r.sort_order,
    createdAt: r.created_at, updatedAt: r.updated_at,
    variants: (r.variants || []).filter(Boolean).map(mapVariant),
    images: (r.images || []).filter(Boolean).map(mapImage),
  };
}

const PRODUCT_QUERY = `
  SELECT p.*, c.name AS category_name,
    COALESCE(v.variants, '[]') AS variants,
    COALESCE(img.images, '[]') AS images
  FROM products p
  LEFT JOIN categories c ON c.id = p.category_id
  LEFT JOIN LATERAL (
    SELECT json_agg(pv.* ORDER BY pv.sort_order) AS variants
    FROM product_variants pv WHERE pv.product_id = p.id
  ) v ON true
  LEFT JOIN LATERAL (
    SELECT json_agg(pi.* ORDER BY pi.sort_order) AS images
    FROM product_images pi WHERE pi.product_id = p.id
  ) img ON true
`;

// ─── GET /api/products — admin: tüm ürünleri listele ───────────────────────────
router.get('/', authenticate, requireAdmin, async (req, res) => {
  try {
    const { rows } = await pool.query(`${PRODUCT_QUERY} ORDER BY p.sort_order ASC, p.created_at DESC`);
    res.json(rows.map(mapProduct));
  } catch (err) {
    console.error('Products GET error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

router.get('/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const { rows } = await pool.query(`${PRODUCT_QUERY} WHERE p.id=$1`, [req.params.id]);
    if (!rows.length) return res.status(404).json({ message: 'Ürün bulunamadı.' });
    res.json(mapProduct(rows[0]));
  } catch (err) {
    console.error('Product GET error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

// ─── POST /api/products — ürün + en az 1 varyant oluştur ───────────────────────
router.post('/', authenticate, requireAdmin, async (req, res) => {
  const { name, categoryId, description, attributes, featured, isNew, isCampaign, sortOrder, variants } = req.body;
  if (!name) return res.status(400).json({ message: 'Ürün adı zorunludur.' });
  if (!Array.isArray(variants) || variants.length === 0)
    return res.status(400).json({ message: 'En az bir varyant (SKU/fiyat/stok) girilmelidir.' });
  for (const v of variants) {
    const validationError = validateVariantInput(v);
    if (validationError) return res.status(400).json({ message: validationError });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows: pRows } = await client.query(
      `INSERT INTO products (category_id, name, slug, description, attributes, featured, is_new, is_campaign, sort_order)
       VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7,$8,$9) RETURNING *`,
      [categoryId || null, name, slugify(name), description || '', JSON.stringify(attributes || []),
       !!featured, !!isNew, !!isCampaign, sortOrder || 0]
    );
    const product = pRows[0];

    for (const v of variants) {
      await client.query(
        `INSERT INTO product_variants (product_id, sku, attribute_values, price, compare_at_price, stock, sort_order)
         VALUES ($1,$2,$3::jsonb,$4,$5,$6,$7)`,
        [product.id, v.sku, JSON.stringify(v.attributeValues || {}), v.price, v.compareAtPrice || null, v.stock || 0, v.sortOrder || 0]
      );
    }

    await client.query('COMMIT');
    const { rows } = await pool.query(`${PRODUCT_QUERY} WHERE p.id=$1`, [product.id]);
    res.status(201).json(mapProduct(rows[0]));
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Products POST error:', err.message);
    if (err.code === '23505') return res.status(409).json({ message: 'Bu SKU zaten kullanılıyor.' });
    res.status(500).json({ message: 'Sunucu hatası.' });
  } finally {
    client.release();
  }
});

router.put('/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const { rows: existing } = await pool.query('SELECT * FROM products WHERE id=$1', [req.params.id]);
    if (!existing.length) return res.status(404).json({ message: 'Ürün bulunamadı.' });

    const { name, categoryId, description, attributes, featured, isNew, isCampaign, active, sortOrder } = req.body;
    const sets = ['updated_at=NOW()'];
    const vals = [];
    let idx = 1;

    if (name !== undefined) {
      sets.push(`name=$${idx++}`); vals.push(name);
      // Slug sadece isim gerçekten değiştiğinde yeniden üretilir — SEO/sepet linklerinin bozulmaması için
      if (name !== existing[0].name) { sets.push(`slug=$${idx++}`); vals.push(slugify(name)); }
    }
    if (categoryId !== undefined)  { sets.push(`category_id=$${idx++}`); vals.push(categoryId || null); }
    if (description !== undefined) { sets.push(`description=$${idx++}`); vals.push(description); }
    if (attributes !== undefined)  { sets.push(`attributes=$${idx++}::jsonb`); vals.push(JSON.stringify(attributes)); }
    if (featured !== undefined)    { sets.push(`featured=$${idx++}`);    vals.push(!!featured); }
    if (isNew !== undefined)       { sets.push(`is_new=$${idx++}`);      vals.push(!!isNew); }
    if (isCampaign !== undefined)  { sets.push(`is_campaign=$${idx++}`); vals.push(!!isCampaign); }
    if (active !== undefined)      { sets.push(`active=$${idx++}`);      vals.push(!!active); }
    if (sortOrder !== undefined)   { sets.push(`sort_order=$${idx++}`);  vals.push(sortOrder); }

    vals.push(req.params.id);
    await pool.query(`UPDATE products SET ${sets.join(', ')} WHERE id=$${idx}`, vals);

    const { rows } = await pool.query(`${PRODUCT_QUERY} WHERE p.id=$1`, [req.params.id]);
    res.json(mapProduct(rows[0]));
  } catch (err) {
    console.error('Products PUT error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

router.delete('/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM products WHERE id=$1', [req.params.id]);
    if (!rows.length) return res.status(404).json({ message: 'Ürün bulunamadı.' });

    const { rows: imgRows } = await pool.query('SELECT url FROM product_images WHERE product_id=$1', [req.params.id]);
    await pool.query('DELETE FROM products WHERE id=$1', [req.params.id]);
    imgRows.forEach(r => {
      const filePath = path.join(__dirname, '..', r.url.replace(/^\/+/, ''));
      fs.unlink(filePath, () => {});
    });
    res.json({ message: 'Silindi.' });
  } catch (err) {
    console.error('Products DELETE error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

// ─── Varyant alt-kaynakları ─────────────────────────────────────────────────────
router.post('/:id/variants', authenticate, requireAdmin, async (req, res) => {
  try {
    const { sku, attributeValues, price, compareAtPrice, stock, sortOrder } = req.body;
    const validationError = validateVariantInput(req.body);
    if (validationError) return res.status(400).json({ message: validationError });

    const { rows } = await pool.query(
      `INSERT INTO product_variants (product_id, sku, attribute_values, price, compare_at_price, stock, sort_order)
       VALUES ($1,$2,$3::jsonb,$4,$5,$6,$7) RETURNING *`,
      [req.params.id, sku, JSON.stringify(attributeValues || {}), price, compareAtPrice || null, stock || 0, sortOrder || 0]
    );
    res.status(201).json(mapVariant(rows[0]));
  } catch (err) {
    console.error('Variant POST error:', err.message);
    if (err.code === '23505') return res.status(409).json({ message: 'Bu SKU zaten kullanılıyor.' });
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

router.put('/:id/variants/:variantId', authenticate, requireAdmin, async (req, res) => {
  try {
    const { sku, attributeValues, price, compareAtPrice, stock, sortOrder, active } = req.body;
    const validationError = validateVariantInput(req.body, true);
    if (validationError) return res.status(400).json({ message: validationError });
    const sets = ['updated_at=NOW()'];
    const vals = [];
    let idx = 1;

    if (sku !== undefined)             { sets.push(`sku=$${idx++}`);              vals.push(sku); }
    if (attributeValues !== undefined) { sets.push(`attribute_values=$${idx++}::jsonb`); vals.push(JSON.stringify(attributeValues)); }
    if (price !== undefined)           { sets.push(`price=$${idx++}`);            vals.push(price); }
    if (compareAtPrice !== undefined)  { sets.push(`compare_at_price=$${idx++}`);  vals.push(compareAtPrice || null); }
    if (stock !== undefined)           { sets.push(`stock=$${idx++}`);            vals.push(stock); }
    if (sortOrder !== undefined)       { sets.push(`sort_order=$${idx++}`);       vals.push(sortOrder); }
    if (active !== undefined)          { sets.push(`active=$${idx++}`);           vals.push(!!active); }

    vals.push(req.params.variantId, req.params.id);
    const { rows } = await pool.query(
      `UPDATE product_variants SET ${sets.join(', ')} WHERE id=$${idx++} AND product_id=$${idx} RETURNING *`,
      vals
    );
    if (!rows.length) return res.status(404).json({ message: 'Varyant bulunamadı.' });
    if (stock !== undefined && Number(rows[0].stock) > 0) {
      notifyStockAvailability(rows[0].id).catch(err => {
        console.error('Stock notification trigger error:', err.message);
      });
    }
    res.json(mapVariant(rows[0]));
  } catch (err) {
    console.error('Variant PUT error:', err.message);
    if (err.code === '23505') return res.status(409).json({ message: 'Bu SKU zaten kullanılıyor.' });
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

router.delete('/:id/variants/:variantId', authenticate, requireAdmin, async (req, res) => {
  try {
    const { rows: countRows } = await pool.query('SELECT COUNT(*) FROM product_variants WHERE product_id=$1', [req.params.id]);
    if (parseInt(countRows[0].count, 10) <= 1)
      return res.status(400).json({ message: 'Bir ürünün en az bir varyantı olmalıdır.' });

    const { rowCount } = await pool.query('DELETE FROM product_variants WHERE id=$1 AND product_id=$2', [req.params.variantId, req.params.id]);
    if (!rowCount) return res.status(404).json({ message: 'Varyant bulunamadı.' });
    res.json({ message: 'Silindi.' });
  } catch (err) {
    console.error('Variant DELETE error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

// ─── Görsel yükleme (çoklu, ürün geneli veya varyanta özel) ────────────────────
router.post('/:id/images', authenticate, requireAdmin, upload.array('images', 10), async (req, res) => {
  try {
    if (!req.files || !req.files.length) return res.status(400).json({ message: 'Dosya yüklenmedi.' });
    const variantId = req.body.variantId || null;

    const inserted = [];
    for (const file of req.files) {
      const url = `/uploads/products/${file.filename}`;
      const { rows } = await pool.query(
        `INSERT INTO product_images (product_id, variant_id, url) VALUES ($1,$2,$3) RETURNING *`,
        [req.params.id, variantId, url]
      );
      inserted.push(mapImage(rows[0]));
    }
    res.status(201).json(inserted);
  } catch (err) {
    console.error('Image upload error:', err.message);
    res.status(500).json({ message: err.message || 'Sunucu hatası.' });
  }
});

router.put('/:id/images/:imageId', authenticate, requireAdmin, async (req, res) => {
  try {
    const { sortOrder, isPrimary } = req.body;
    if (isPrimary) {
      await pool.query('UPDATE product_images SET is_primary=false WHERE product_id=$1', [req.params.id]);
    }
    const sets = [];
    const vals = [];
    let idx = 1;
    if (sortOrder !== undefined) { sets.push(`sort_order=$${idx++}`); vals.push(sortOrder); }
    if (isPrimary !== undefined) { sets.push(`is_primary=$${idx++}`); vals.push(!!isPrimary); }
    if (!sets.length) return res.status(400).json({ message: 'Güncellenecek alan yok.' });

    vals.push(req.params.imageId, req.params.id);
    const { rows } = await pool.query(
      `UPDATE product_images SET ${sets.join(', ')} WHERE id=$${idx++} AND product_id=$${idx} RETURNING *`,
      vals
    );
    if (!rows.length) return res.status(404).json({ message: 'Görsel bulunamadı.' });
    res.json(mapImage(rows[0]));
  } catch (err) {
    console.error('Image PUT error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

router.delete('/:id/images/:imageId', authenticate, requireAdmin, async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM product_images WHERE id=$1 AND product_id=$2', [req.params.imageId, req.params.id]);
    if (!rows.length) return res.status(404).json({ message: 'Görsel bulunamadı.' });

    await pool.query('DELETE FROM product_images WHERE id=$1', [req.params.imageId]);
    const filePath = path.join(__dirname, '..', rows[0].url.replace(/^\/+/, ''));
    fs.unlink(filePath, () => {});
    res.json({ message: 'Silindi.' });
  } catch (err) {
    console.error('Image DELETE error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

module.exports = router;
