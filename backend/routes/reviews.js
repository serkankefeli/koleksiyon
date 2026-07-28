const express = require('express');
const router = express.Router();
const pool = require('../db');
const { authenticate, requireCustomer, requireAdmin } = require('../middleware/auth');

function mapReview(r) {
  return {
    id: r.id, productId: r.product_id, customerName: r.customer_name,
    rating: r.rating, comment: r.comment, verifiedPurchase: r.verified_purchase,
    createdAt: r.created_at,
  };
}

// GET /api/reviews/product/:productId — public: ürüne ait yorumlar + özet
router.get('/product/:productId', async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT pr.*, u.name AS customer_name
       FROM product_reviews pr JOIN users u ON u.id = pr.customer_id
       WHERE pr.product_id=$1 ORDER BY pr.created_at DESC`,
      [req.params.productId]
    );
    const count = rows.length;
    const avg = count ? rows.reduce((s, r) => s + r.rating, 0) / count : 0;
    res.json({ reviews: rows.map(mapReview), avgRating: Math.round(avg * 10) / 10, reviewCount: count });
  } catch (err) {
    console.error('Reviews GET error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

// GET /api/reviews — admin: tüm yorumları listele (moderasyon)
router.get('/', authenticate, requireAdmin, async (req, res) => {
  const { rows } = await pool.query(
    `SELECT pr.*, u.name AS customer_name, p.name AS product_name
     FROM product_reviews pr
     JOIN users u ON u.id = pr.customer_id
     JOIN products p ON p.id = pr.product_id
     ORDER BY pr.created_at DESC`
  );
  res.json(rows.map(r => ({ ...mapReview(r), productName: r.product_name })));
});

// POST /api/reviews — müşteri yorum bırakır (ürün başına 1 kez)
router.post('/', authenticate, requireCustomer, async (req, res) => {
  try {
    const { productId, rating, comment } = req.body;
    const ratingNum = parseInt(rating, 10);
    if (!productId || !ratingNum || ratingNum < 1 || ratingNum > 5)
      return res.status(400).json({ message: 'Ürün ve 1-5 arası bir puan zorunludur.' });

    const { rows: purchaseRows } = await pool.query(
      `SELECT EXISTS (
         SELECT 1 FROM orders o
         JOIN order_items oi ON oi.order_id = o.id
         JOIN product_variants pv ON pv.id = oi.variant_id
         WHERE o.customer_id=$1 AND o.payment_status='paid' AND pv.product_id=$2
       ) AS purchased`,
      [req.user.id, productId]
    );
    const verifiedPurchase = purchaseRows[0].purchased;

    const { rows } = await pool.query(
      `INSERT INTO product_reviews (product_id, customer_id, rating, comment, verified_purchase)
       VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [productId, req.user.id, ratingNum, comment || '', verifiedPurchase]
    );
    res.status(201).json({ ...mapReview(rows[0]), customerName: req.user.name });
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ message: 'Bu ürüne zaten bir yorum bıraktınız.' });
    console.error('Review POST error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

// DELETE /api/reviews/:id — yorumu yazan müşteri veya admin silebilir
router.delete('/:id', authenticate, async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM product_reviews WHERE id=$1', [req.params.id]);
    if (!rows.length) return res.status(404).json({ message: 'Yorum bulunamadı.' });

    const isOwner = req.user.role === 'customer' && rows[0].customer_id === req.user.id;
    if (req.user.role !== 'admin' && !isOwner)
      return res.status(403).json({ message: 'Bu yorumu silme yetkiniz yok.' });

    await pool.query('DELETE FROM product_reviews WHERE id=$1', [req.params.id]);
    res.json({ message: 'Silindi.' });
  } catch (err) {
    console.error('Review DELETE error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

module.exports = router;
