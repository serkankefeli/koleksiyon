const express = require('express');
const router = express.Router();
const pool = require('../db');
const { authenticate, requireCustomer, requireAdmin } = require('../middleware/auth');
const { normalizeReviewSubmission, normalizeModerationDecision } = require('../services/reviewModeration');

function mapReview(r) {
  return {
    id: r.id, productId: r.product_id, customerId: r.customer_id, customerName: r.customer_name,
    rating: r.rating, comment: r.comment, verifiedPurchase: r.verified_purchase,
    status: r.status || 'approved', moderationNote: r.moderation_note || '',
    moderatedAt: r.moderated_at, createdAt: r.created_at,
  };
}

// GET /api/reviews/product/:productId — public: ürüne ait yorumlar + özet
router.get('/product/:productId', async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT pr.*, u.name AS customer_name
       FROM product_reviews pr JOIN users u ON u.id = pr.customer_id
       WHERE pr.product_id=$1
         AND (pr.status='approved' OR pr.customer_id=$2)
       ORDER BY pr.created_at DESC`,
      [req.params.productId, req.user?.role === 'customer' ? req.user.id : '']
    );
    const approved = rows.filter(row => row.status === 'approved');
    const count = approved.length;
    const avg = count ? approved.reduce((sum, row) => sum + row.rating, 0) / count : 0;
    res.json({
      reviews: rows.map(row => ({ ...mapReview(row), isOwner: row.customer_id === req.user?.id })),
      avgRating: Math.round(avg * 10) / 10,
      reviewCount: count,
    });
  } catch (err) {
    console.error('Reviews GET error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

// GET /api/reviews — admin: tüm yorumları listele (moderasyon)
router.get('/', authenticate, requireAdmin, async (req, res) => {
  try {
    const status = ['pending', 'approved', 'rejected'].includes(req.query.status) ? req.query.status : '';
    const search = String(req.query.search || '').trim().slice(0, 100);
    const { rows } = await pool.query(
      `SELECT pr.*, u.name AS customer_name, u.email AS customer_email, p.name AS product_name
       FROM product_reviews pr
       JOIN users u ON u.id = pr.customer_id
       JOIN products p ON p.id = pr.product_id
       WHERE ($1='' OR pr.status=$1)
         AND ($2='' OR p.name ILIKE '%' || $2 || '%' OR u.name ILIKE '%' || $2 || '%' OR u.email ILIKE '%' || $2 || '%')
       ORDER BY pr.created_at DESC`,
      [status, search]
    );
    res.json(rows.map(r => ({ ...mapReview(r), productName: r.product_name, customerEmail: r.customer_email })));
  } catch (err) {
    console.error('Admin reviews GET error:', err.message);
    res.status(500).json({ message: 'Yorumlar yüklenemedi.' });
  }
});

// POST /api/reviews — müşteri yorum bırakır (ürün başına 1 kez)
router.post('/', authenticate, requireCustomer, async (req, res) => {
  try {
    const validation = normalizeReviewSubmission(req.body);
    if (validation.error) return res.status(400).json({ message: validation.error });
    const { productId, rating, comment } = validation.value;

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
      `INSERT INTO product_reviews (product_id, customer_id, rating, comment, verified_purchase, status)
       VALUES ($1,$2,$3,$4,$5,'pending') RETURNING *`,
      [productId, req.user.id, rating, comment, verifiedPurchase]
    );
    res.status(201).json({ ...mapReview(rows[0]), customerName: req.user.name });
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ message: 'Bu ürüne zaten bir yorum bıraktınız.' });
    console.error('Review POST error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

// PUT /api/reviews/:id/moderation — admin onay/red ve moderasyon notu
router.put('/:id/moderation', authenticate, requireAdmin, async (req, res) => {
  try {
    const validation = normalizeModerationDecision(req.body);
    if (validation.error) return res.status(400).json({ message: validation.error });
    const { status, note } = validation.value;
    const { rows } = await pool.query(
      `UPDATE product_reviews
          SET status=$2, moderation_note=$3, moderated_by=$4, moderated_at=NOW()
        WHERE id=$1
        RETURNING *`,
      [req.params.id, status, note, req.user.id]
    );
    if (!rows.length) return res.status(404).json({ message: 'Yorum bulunamadı.' });
    res.json(mapReview(rows[0]));
  } catch (err) {
    console.error('Review moderation error:', err.message);
    res.status(500).json({ message: 'Yorum durumu güncellenemedi.' });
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
