const express = require('express');
const router = express.Router();
const pool = require('../db');

function mapVariant(v) {
  if (!v) return null;
  return {
    id: v.id, sku: v.sku, attributeValues: v.attribute_values || {},
    price: Number(v.price), compareAtPrice: v.compare_at_price != null ? Number(v.compare_at_price) : null,
    stock: v.stock,
  };
}
function mapImage(i) {
  if (!i) return null;
  return {
    id: i.id, variantId: i.variant_id, url: i.url,
    mediaType: i.media_type || 'image', isPrimary: i.is_primary,
  };
}
function mapCatalogProduct(r) {
  return {
    id: r.id, categoryId: r.category_id, categoryName: r.category_name || null, categorySlug: r.category_slug || null,
    name: r.name, slug: r.slug, description: r.description,
    attributes: r.attributes || [],
    featured: r.featured, isNew: r.is_new, isCampaign: r.is_campaign,
    shippingExtraFee: Number(r.shipping_extra_fee || 0),
    priceRange: { min: r.min_price != null ? Number(r.min_price) : null, max: r.max_price != null ? Number(r.max_price) : null },
    totalStock: r.total_stock != null ? Number(r.total_stock) : 0,
    avgRating: r.avg_rating != null ? Math.round(Number(r.avg_rating) * 10) / 10 : null,
    reviewCount: r.review_count != null ? Number(r.review_count) : 0,
    variants: (r.variants || []).filter(Boolean).map(mapVariant),
    images: (r.images || []).filter(Boolean).map(mapImage),
  };
}

const CATALOG_QUERY = `
  SELECT p.*, c.name AS category_name, c.slug AS category_slug,
    COALESCE(v.variants, '[]') AS variants,
    COALESCE(img.images, '[]') AS images,
    v.min_price, v.max_price, v.total_stock,
    rv.avg_rating, rv.review_count
  FROM products p
  LEFT JOIN categories c ON c.id = p.category_id
  LEFT JOIN LATERAL (
    SELECT json_agg(pv.* ORDER BY pv.sort_order) AS variants,
           MIN(pv.price) AS min_price, MAX(pv.price) AS max_price, SUM(pv.stock) AS total_stock
    FROM product_variants pv WHERE pv.product_id = p.id AND pv.active = true
  ) v ON true
  LEFT JOIN LATERAL (
    SELECT json_agg(pi.* ORDER BY pi.sort_order, pi.id) AS images
    FROM product_images pi WHERE pi.product_id = p.id
  ) img ON true
  LEFT JOIN LATERAL (
    SELECT AVG(pr.rating) AS avg_rating, COUNT(*) AS review_count
    FROM product_reviews pr WHERE pr.product_id = p.id AND pr.status='approved'
  ) rv ON true
`;

const RESERVED_PARAMS = new Set(['category', 'search', 'minPrice', 'maxPrice', 'sort', 'page', 'pageSize', 'featured', 'campaign', 'inStock']);

// GET /api/catalog/products — filtreli/sayfalanmış public ürün listesi
router.get('/products', async (req, res) => {
  try {
    const { category, search, minPrice, maxPrice, sort, page = '1', pageSize = '24', featured, campaign, inStock } = req.query;
    const conditions = ['p.active = true'];
    const params = [];
    let idx = 1;

    if (category) {
      // Ana kategori seçildiğinde alt kategorilerdeki ürünler de listelenir (en fazla 3 seviye).
      conditions.push(`p.category_id IN (
        WITH RECURSIVE tree AS (
          SELECT id FROM categories WHERE slug=$${idx} OR id=$${idx} OR $${idx} = ANY(legacy_slugs)
          UNION
          SELECT c.id FROM categories c JOIN tree t ON c.parent_id = t.id
        ) SELECT id FROM tree)`);
      params.push(category); idx++;
    }
    if (search) {
      conditions.push(`(p.name ILIKE $${idx} OR p.description ILIKE $${idx})`);
      params.push(`%${search}%`); idx++;
    }
    if (featured === 'true') conditions.push('p.featured = true');
    if (campaign === 'true') conditions.push('p.is_campaign = true');
    if (inStock === 'true') {
      conditions.push('EXISTS (SELECT 1 FROM product_variants pv WHERE pv.product_id=p.id AND pv.active=true AND pv.stock > 0)');
    }
    if (minPrice) {
      conditions.push(`EXISTS (SELECT 1 FROM product_variants pv WHERE pv.product_id=p.id AND pv.active=true AND pv.price >= $${idx})`);
      params.push(minPrice); idx++;
    }
    if (maxPrice) {
      conditions.push(`EXISTS (SELECT 1 FROM product_variants pv WHERE pv.product_id=p.id AND pv.active=true AND pv.price <= $${idx})`);
      params.push(maxPrice); idx++;
    }
    // Varyant özniteliklerine göre filtre (örn. ?teknik=yagliboya&boyut=50x70)
    Object.entries(req.query).filter(([k]) => !RESERVED_PARAMS.has(k)).forEach(([k, v]) => {
      conditions.push(`EXISTS (SELECT 1 FROM product_variants pv WHERE pv.product_id=p.id AND pv.active=true AND pv.attribute_values->>$${idx} = $${idx + 1})`);
      params.push(k, v); idx += 2;
    });

    const sortSql = {
      price_asc: 'v.min_price ASC NULLS LAST',
      price_desc: 'v.max_price DESC NULLS LAST',
      newest: 'p.created_at DESC',
      featured: 'p.featured DESC, p.sort_order ASC',
    }[sort] || 'p.sort_order ASC, p.created_at DESC';

    const limit = Math.min(parseInt(pageSize, 10) || 24, 100);
    const offset = (Math.max(parseInt(page, 10) || 1, 1) - 1) * limit;

    const countResult = await pool.query(
      `SELECT COUNT(*) FROM products p WHERE ${conditions.join(' AND ')}`,
      params
    );
    const total = parseInt(countResult.rows[0].count, 10);

    params.push(limit, offset);
    const { rows } = await pool.query(
      `${CATALOG_QUERY} WHERE ${conditions.join(' AND ')} ORDER BY ${sortSql} LIMIT $${idx} OFFSET $${idx + 1}`,
      params
    );

    res.json({
      products: rows.map(mapCatalogProduct),
      total, page: parseInt(page, 10) || 1, pageSize: limit,
      totalPages: Math.ceil(total / limit) || 1,
    });
  } catch (err) {
    console.error('Catalog products GET error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

// GET /api/catalog/products/:slug — ürün detayı
router.get('/products/:slug', async (req, res) => {
  try {
    // Eski adresle gelen istek de bulunur; yanıttaki güncel slug ile istemci adresi düzeltir.
    const { rows } = await pool.query(
      `${CATALOG_QUERY} WHERE (p.slug=$1 OR $1 = ANY(p.legacy_slugs)) AND p.active=true ORDER BY (p.slug=$1) DESC LIMIT 1`,
      [req.params.slug]
    );
    if (!rows.length) return res.status(404).json({ message: 'Ürün bulunamadı.' });
    res.json(mapCatalogProduct(rows[0]));
  } catch (err) {
    console.error('Catalog product detail error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

module.exports = router;
module.exports.CATALOG_QUERY = CATALOG_QUERY;
module.exports.mapCatalogProduct = mapCatalogProduct;
