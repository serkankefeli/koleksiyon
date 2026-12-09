const express = require('express');
const router = express.Router();
const pool = require('../db');
const { authenticate, requireAdmin } = require('../middleware/auth');

router.use(authenticate, requireAdmin);

router.get('/favorites', async (req, res) => {
  try {
    const [productsResult, recentResult, summaryResult] = await Promise.all([
      pool.query(
        `SELECT p.id, p.name, p.slug, c.name AS category_name,
                COUNT(w.id)::int AS favorite_count,
                MAX(w.created_at) AS last_favorited_at,
                jsonb_agg(jsonb_build_object(
                  'id', u.id, 'name', u.name, 'email', u.email, 'createdAt', w.created_at
                ) ORDER BY w.created_at DESC) AS customers,
                (SELECT url FROM product_images WHERE product_id=p.id ORDER BY is_primary DESC, sort_order ASC LIMIT 1) AS image_url
         FROM wishlist_items w
         JOIN products p ON p.id=w.product_id
         JOIN users u ON u.id=w.customer_id
         LEFT JOIN categories c ON c.id=p.category_id
         GROUP BY p.id, p.name, p.slug, c.name
         ORDER BY favorite_count DESC, last_favorited_at DESC
         LIMIT 100`
      ),
      pool.query(
        `SELECT w.created_at, u.id AS customer_id, u.name AS customer_name, u.email AS customer_email,
                p.id AS product_id, p.name AS product_name
         FROM wishlist_items w
         JOIN users u ON u.id=w.customer_id
         JOIN products p ON p.id=w.product_id
         ORDER BY w.created_at DESC
         LIMIT 30`
      ),
      pool.query(
        `SELECT COUNT(*)::int AS total_favorites,
                COUNT(DISTINCT customer_id)::int AS interested_customers,
                COUNT(DISTINCT product_id)::int AS favorited_products
         FROM wishlist_items`
      ),
    ]);

    res.json({
      summary: {
        totalFavorites: summaryResult.rows[0].total_favorites,
        interestedCustomers: summaryResult.rows[0].interested_customers,
        favoritedProducts: summaryResult.rows[0].favorited_products,
      },
      products: productsResult.rows.map(row => ({
        id: row.id,
        name: row.name,
        slug: row.slug,
        categoryName: row.category_name,
        favoriteCount: row.favorite_count,
        lastFavoritedAt: row.last_favorited_at,
        imageUrl: row.image_url,
        customers: Array.isArray(row.customers) ? row.customers : [],
      })),
      recent: recentResult.rows.map(row => ({
        createdAt: row.created_at,
        customerId: row.customer_id,
        customerName: row.customer_name,
        customerEmail: row.customer_email,
        productId: row.product_id,
        productName: row.product_name,
      })),
    });
  } catch (err) {
    console.error('Favorite insights GET error:', err.message);
    res.status(500).json({ message: 'Favori analizi yüklenemedi.' });
  }
});

module.exports = router;
