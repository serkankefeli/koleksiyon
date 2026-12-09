const express = require('express');
const router = express.Router();
const path = require('path');
const multer = require('multer');
const { authenticate, requireAdmin } = require('../middleware/auth');
const pool = require('../db');
const { notifyStockAvailability } = require('../services/stockNotification');
const detectMediaFile = require('../utils/detectMediaFile');
const { storeMedia, deleteMedia } = require('../services/mediaStorage');
const { parseShippingExtraFee } = require('../services/shippingFee');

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
const ALLOWED_MIMES = {
  'image/jpeg': { extension: '.jpg', mediaType: 'image', contentType: 'image/jpeg' },
  'image/png': { extension: '.png', mediaType: 'image', contentType: 'image/png' },
  'image/webp': { extension: '.webp', mediaType: 'image', contentType: 'image/webp' },
  'video/mp4': { extension: '.mp4', mediaType: 'video', contentType: 'video/mp4' },
  'video/webm': { extension: '.webm', mediaType: 'video', contentType: 'video/webm' },
};
const MAX_MEDIA_PER_PRODUCT = 20;
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024, files: 10 },
  fileFilter: (req, file, cb) => {
    const mime = file.mimetype.toLowerCase();
    const ext = path.extname(file.originalname).toLowerCase();
    const allowed = ALLOWED_MIMES[mime];
    const extensionMatches = allowed && (
      allowed.extension === ext || (allowed.extension === '.jpg' && ext === '.jpeg')
    );
    if (extensionMatches) cb(null, true);
    else cb(new Error('Sadece JPG, PNG, WEBP, MP4 veya WEBM dosyaları yüklenebilir.'));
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
  return {
    id: i.id, productId: i.product_id, variantId: i.variant_id, url: i.url,
    mediaType: i.media_type || 'image', sortOrder: i.sort_order, isPrimary: i.is_primary,
  };
}
function mapProduct(r) {
  return {
    id: r.id, categoryId: r.category_id, categoryName: r.category_name || null,
    name: r.name, slug: r.slug, description: r.description,
    attributes: r.attributes || [],
    featured: r.featured, isNew: r.is_new, isCampaign: r.is_campaign, active: r.active, sortOrder: r.sort_order,
    shippingExtraFee: Number(r.shipping_extra_fee || 0),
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
    SELECT json_agg(pi.* ORDER BY pi.sort_order, pi.id) AS images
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
  const shippingExtra = parseShippingExtraFee(req.body.shippingExtraFee);
  if (shippingExtra.error) return res.status(400).json({ message: shippingExtra.error });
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
      `INSERT INTO products (category_id, name, slug, description, attributes, featured, is_new, is_campaign, sort_order, shipping_extra_fee)
       VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7,$8,$9,$10) RETURNING *`,
      [categoryId || null, name, slugify(name), description || '', JSON.stringify(attributes || []),
       !!featured, !!isNew, !!isCampaign, sortOrder || 0, shippingExtra.value || 0]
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

// Ürünlerin vitrin sırasını toplu kaydeder: { productIds: [...] } (tüm ürünler, istenen sırada).
// Sıra 1'den başlar; sonradan eklenen ürünler 0 ile en üstte (en yeni) görünür.
router.put('/order', authenticate, requireAdmin, async (req, res) => {
  const ids = req.body?.productIds;
  if (!Array.isArray(ids) || !ids.length || ids.length > 5000 ||
      !ids.every(id => typeof id === 'string' && id.length > 0 && id.length <= 64) ||
      new Set(ids).size !== ids.length) {
    return res.status(400).json({ message: 'Geçersiz sıralama listesi.' });
  }
  let client;
  try {
    client = await pool.connect();
    await client.query('BEGIN');
    const { rows } = await client.query('SELECT id FROM products');
    const known = new Set(rows.map(row => row.id));
    if (rows.length !== ids.length || !ids.every(id => known.has(id))) {
      await client.query('ROLLBACK');
      return res.status(400).json({ message: 'Liste tüm ürünleri içermelidir. Sayfayı yenileyip tekrar deneyin.' });
    }
    await client.query(
      `UPDATE products p SET sort_order = o.position
         FROM unnest($1::text[]) WITH ORDINALITY AS o(id, position)
        WHERE p.id = o.id`,
      [ids]
    );
    await client.query('COMMIT');
    res.json({ message: 'Vitrin sırası kaydedildi.' });
  } catch (err) {
    if (client) await client.query('ROLLBACK').catch(() => {});
    console.error('Product order error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  } finally {
    client?.release();
  }
});

router.put('/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const { rows: existing } = await pool.query('SELECT * FROM products WHERE id=$1', [req.params.id]);
    if (!existing.length) return res.status(404).json({ message: 'Ürün bulunamadı.' });

    const { name, categoryId, description, attributes, featured, isNew, isCampaign, active, sortOrder } = req.body;
    const shippingExtra = parseShippingExtraFee(req.body.shippingExtraFee);
    if (shippingExtra.error) return res.status(400).json({ message: shippingExtra.error });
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
    if (shippingExtra.value !== undefined) { sets.push(`shipping_extra_fee=$${idx++}`); vals.push(shippingExtra.value); }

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
    const cleanup = await Promise.allSettled(imgRows.map(row => deleteMedia(row.url)));
    cleanup.filter(result => result.status === 'rejected').forEach(result => {
      console.error('Product media cleanup error:', result.reason?.message);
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
router.post(
  '/:id/images',
  authenticate,
  requireAdmin,
  upload.fields([{ name: 'media', maxCount: 10 }, { name: 'images', maxCount: 10 }]),
  async (req, res) => {
  const files = [...(req.files?.media || []), ...(req.files?.images || [])];
  let client;
  const storedMedia = [];
  try {
    if (!files.length) return res.status(400).json({ message: 'Dosya yüklenmedi.' });
    if (files.reduce((total, file) => total + file.size, 0) > 100 * 1024 * 1024) {
      return res.status(400).json({ message: 'Tek istekte en fazla 100 MB medya yüklenebilir.' });
    }
    const variantId = req.body.variantId || null;

    const verified = files.map(file => {
      const detected = detectMediaFile(file.buffer.subarray(0, 32));
      const expected = ALLOWED_MIMES[file.mimetype.toLowerCase()];
      const sizeLimit = detected?.mediaType === 'video' ? 50 * 1024 * 1024 : 8 * 1024 * 1024;
      if (!detected || !expected || detected.extension !== expected.extension ||
          detected.mediaType !== expected.mediaType || file.size > sizeLimit) {
        throw Object.assign(new Error('Geçersiz ürün medya dosyası.'), { statusCode: 400 });
      }
      return { file, detected };
    });

    client = await pool.connect();
    await client.query('BEGIN');
    if (variantId) {
      const variantCheck = await client.query(
        'SELECT 1 FROM product_variants WHERE id=$1 AND product_id=$2',
        [variantId, req.params.id]
      );
      if (!variantCheck.rowCount) {
        throw Object.assign(new Error('Seçilen varyant bu ürüne ait değil.'), { statusCode: 400 });
      }
    }

    const { rows: [state] } = await client.query(
      `SELECT COUNT(*)::int AS count,
              COALESCE(MAX(sort_order), -1)::int AS max_order,
              BOOL_OR(is_primary AND media_type = 'image') AS has_primary
         FROM product_images WHERE product_id=$1`,
      [req.params.id]
    );
    if (state.count + verified.length > MAX_MEDIA_PER_PRODUCT) {
      throw Object.assign(
        new Error(`Bir ürüne en fazla ${MAX_MEDIA_PER_PRODUCT} fotoğraf veya video eklenebilir (şu an ${state.count}).`),
        { statusCode: 400 }
      );
    }
    let nextOrder = state.max_order + 1;
    let needsPrimary = !state.has_primary;

    const inserted = [];
    for (const { file, detected } of verified) {
      const stored = await storeMedia({
        buffer: file.buffer,
        category: 'products',
        extension: detected.extension,
        contentType: ALLOWED_MIMES[file.mimetype.toLowerCase()].contentType,
        filenamePrefix: req.params.id,
      });
      storedMedia.push(stored);
      const makePrimary = needsPrimary && detected.mediaType === 'image';
      if (makePrimary) needsPrimary = false;
      const { rows } = await client.query(
        `INSERT INTO product_images (product_id, variant_id, url, media_type, sort_order, is_primary)
         VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
        [req.params.id, variantId, stored.url, detected.mediaType, nextOrder++, makePrimary]
      );
      inserted.push(mapImage(rows[0]));
    }
    await client.query('COMMIT');
    res.status(201).json(inserted);
  } catch (err) {
    if (client) await client.query('ROLLBACK').catch(() => {});
    await Promise.allSettled(storedMedia.map(item => deleteMedia(item.url)));
    console.error('Image upload error:', err.message);
    res.status(err.statusCode || 500).json({
      message: err.statusCode ? err.message : 'Medya dosyaları yüklenemedi.',
    });
  } finally {
    client?.release();
  }
});

// Galeri sırasını toplu kaydeder: { imageIds: [3, 1, 2] }
router.put('/:id/images/order', authenticate, requireAdmin, async (req, res) => {
  const ids = req.body?.imageIds;
  if (!Array.isArray(ids) || !ids.length || ids.length > MAX_MEDIA_PER_PRODUCT ||
      !ids.every(id => Number.isInteger(Number(id)) && Number(id) > 0) ||
      new Set(ids.map(Number)).size !== ids.length) {
    return res.status(400).json({ message: 'Geçersiz sıralama listesi.' });
  }
  let client;
  try {
    client = await pool.connect();
    await client.query('BEGIN');
    const { rows } = await client.query(
      'SELECT id FROM product_images WHERE product_id=$1',
      [req.params.id]
    );
    const owned = new Set(rows.map(row => row.id));
    if (rows.length !== ids.length || !ids.every(id => owned.has(Number(id)))) {
      await client.query('ROLLBACK');
      return res.status(400).json({ message: 'Liste, ürünün tüm medya dosyalarını içermelidir.' });
    }
    for (const [index, id] of ids.entries()) {
      await client.query('UPDATE product_images SET sort_order=$1 WHERE id=$2', [index, Number(id)]);
    }
    await client.query('COMMIT');
    res.json({ message: 'Sıralama kaydedildi.' });
  } catch (err) {
    if (client) await client.query('ROLLBACK').catch(() => {});
    console.error('Image order error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  } finally {
    client?.release();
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
    if (rows[0].is_primary) {
      await pool.query(
        `UPDATE product_images SET is_primary=true WHERE id=(
           SELECT id FROM product_images WHERE product_id=$1 AND media_type='image'
           ORDER BY sort_order, id LIMIT 1)`,
        [req.params.id]
      );
    }
    await deleteMedia(rows[0].url).catch(error => {
      console.error('Deleted product media cleanup error:', error.message);
    });
    res.json({ message: 'Silindi.' });
  } catch (err) {
    console.error('Image DELETE error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

module.exports = router;
