const express = require('express');
const router = express.Router();
const pool = require('../db');
const { authenticate, requireAdmin } = require('../middleware/auth');

router.use(authenticate, requireAdmin);

function mapCustomer(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone || '',
    active: row.active,
    emailVerified: !!row.email_verified_at,
    orderCount: Number(row.order_count || 0),
    paidOrderCount: Number(row.paid_order_count || 0),
    totalSpent: Number(row.total_spent || 0),
    wishlistCount: Number(row.wishlist_count || 0),
    reviewCount: Number(row.review_count || 0),
    createdAt: row.created_at,
    lastOrderAt: row.last_order_at,
  };
}

router.get('/', async (req, res) => {
  try {
    const search = String(req.query.search || '').trim().slice(0, 100);
    const status = ['active', 'inactive'].includes(req.query.status) ? req.query.status : '';
    const verification = ['verified', 'unverified'].includes(req.query.verification) ? req.query.verification : '';
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const pageSize = Math.min(Math.max(parseInt(req.query.pageSize, 10) || 30, 1), 100);
    const offset = (page - 1) * pageSize;

    const conditions = ["u.role='customer'"];
    const params = [];
    let index = 1;
    if (search) {
      conditions.push(`(u.name ILIKE $${index} OR u.email ILIKE $${index} OR u.phone ILIKE $${index})`);
      params.push(`%${search}%`);
      index += 1;
    }
    if (status) conditions.push(`u.active=${status === 'active' ? 'true' : 'false'}`);
    if (verification) conditions.push(`u.email_verified_at IS ${verification === 'verified' ? 'NOT ' : ''}NULL`);
    const where = conditions.join(' AND ');

    const [countResult, summaryResult] = await Promise.all([
      pool.query(`SELECT COUNT(*)::int AS count FROM users u WHERE ${where}`, params),
      pool.query(
        `SELECT
           COUNT(*)::int AS total,
           COUNT(*) FILTER (WHERE active=true)::int AS active,
           COUNT(*) FILTER (WHERE active=false)::int AS inactive,
           COUNT(*) FILTER (WHERE email_verified_at IS NULL)::int AS unverified
         FROM users WHERE role='customer'`
      ),
    ]);

    const listParams = [...params, pageSize, offset];
    const { rows } = await pool.query(
      `SELECT u.*,
          (SELECT COUNT(*)::int FROM orders o WHERE o.customer_id=u.id) AS order_count,
          (SELECT COUNT(*)::int FROM orders o WHERE o.customer_id=u.id AND o.payment_status='paid') AS paid_order_count,
          (SELECT COALESCE(SUM(o.total), 0) FROM orders o WHERE o.customer_id=u.id AND o.payment_status='paid') AS total_spent,
          (SELECT MAX(o.created_at) FROM orders o WHERE o.customer_id=u.id) AS last_order_at,
          (SELECT COUNT(*)::int FROM wishlist_items w WHERE w.customer_id=u.id) AS wishlist_count,
          (SELECT COUNT(*)::int FROM product_reviews pr WHERE pr.customer_id=u.id) AS review_count
       FROM users u
       WHERE ${where}
       ORDER BY u.created_at DESC
       LIMIT $${index} OFFSET $${index + 1}`,
      listParams
    );

    const total = Number(countResult.rows[0].count);
    const summary = summaryResult.rows[0];
    res.json({
      customers: rows.map(mapCustomer),
      summary: {
        total: Number(summary.total),
        active: Number(summary.active),
        inactive: Number(summary.inactive),
        unverified: Number(summary.unverified),
      },
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize) || 1,
    });
  } catch (error) {
    console.error('Admin customers GET error:', error.message);
    res.status(500).json({ message: 'Müşteri listesi yüklenemedi.' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT u.*,
          (SELECT COUNT(*)::int FROM orders o WHERE o.customer_id=u.id) AS order_count,
          (SELECT COUNT(*)::int FROM orders o WHERE o.customer_id=u.id AND o.payment_status='paid') AS paid_order_count,
          (SELECT COALESCE(SUM(o.total), 0) FROM orders o WHERE o.customer_id=u.id AND o.payment_status='paid') AS total_spent,
          (SELECT MAX(o.created_at) FROM orders o WHERE o.customer_id=u.id) AS last_order_at,
          (SELECT COUNT(*)::int FROM wishlist_items w WHERE w.customer_id=u.id) AS wishlist_count,
          (SELECT COUNT(*)::int FROM product_reviews pr WHERE pr.customer_id=u.id) AS review_count
       FROM users u
       WHERE u.id=$1 AND u.role='customer'
      `,
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ message: 'Müşteri bulunamadı.' });

    const [ordersResult, addressesResult, couponsResult, reviewsResult, favoritesResult] = await Promise.all([
      pool.query(
        `SELECT id, order_number, total, payment_status, fulfillment_status, created_at
         FROM orders WHERE customer_id=$1 ORDER BY created_at DESC LIMIT 10`,
        [req.params.id]
      ),
      pool.query(
        `SELECT id, label, city, district, is_default
         FROM customer_addresses WHERE customer_id=$1 ORDER BY is_default DESC, created_at DESC`,
        [req.params.id]
      ),
      pool.query(
        `SELECT c.id, c.code, c.type, c.value, c.active, c.expires_at
         FROM coupon_assignments ca JOIN coupons c ON c.id=ca.coupon_id
         WHERE ca.customer_id=$1 ORDER BY ca.created_at DESC`,
        [req.params.id]
      ),
      pool.query(
        `SELECT status, COUNT(*)::int AS count
         FROM product_reviews WHERE customer_id=$1 GROUP BY status`,
        [req.params.id]
      ),
      pool.query(
        `SELECT p.id, p.name, p.slug, w.created_at,
                (SELECT url FROM product_images WHERE product_id=p.id ORDER BY is_primary DESC, sort_order ASC LIMIT 1) AS image_url
         FROM wishlist_items w
         JOIN products p ON p.id=w.product_id
         WHERE w.customer_id=$1
         ORDER BY w.created_at DESC`,
        [req.params.id]
      ),
    ]);

    res.json({
      customer: mapCustomer(rows[0]),
      recentOrders: ordersResult.rows.map(order => ({
        id: order.id,
        orderNumber: order.order_number,
        total: Number(order.total),
        paymentStatus: order.payment_status,
        fulfillmentStatus: order.fulfillment_status,
        createdAt: order.created_at,
      })),
      addresses: addressesResult.rows.map(address => ({
        id: address.id,
        label: address.label,
        city: address.city,
        district: address.district,
        isDefault: address.is_default,
      })),
      coupons: couponsResult.rows.map(coupon => ({
        id: coupon.id,
        code: coupon.code,
        type: coupon.type,
        value: Number(coupon.value),
        active: coupon.active,
        expiresAt: coupon.expires_at,
      })),
      reviewSummary: Object.fromEntries(reviewsResult.rows.map(review => [review.status, Number(review.count)])),
      favorites: favoritesResult.rows.map(item => ({
        id: item.id,
        name: item.name,
        slug: item.slug,
        imageUrl: item.image_url,
        createdAt: item.created_at,
      })),
    });
  } catch (error) {
    console.error('Admin customer detail error:', error.message);
    res.status(500).json({ message: 'Müşteri detayı yüklenemedi.' });
  }
});

router.put('/:id/status', async (req, res) => {
  if (typeof req.body.active !== 'boolean') {
    return res.status(400).json({ message: 'Aktif durumu true veya false olmalıdır.' });
  }
  try {
    const { rows } = await pool.query(
      `UPDATE users
          SET active=$2,
              token_version=CASE WHEN $2=false AND active=true THEN token_version+1 ELSE token_version END
        WHERE id=$1 AND role='customer'
        RETURNING *`,
      [req.params.id, req.body.active]
    );
    if (!rows.length) return res.status(404).json({ message: 'Müşteri bulunamadı.' });
    res.json({
      id: rows[0].id,
      active: rows[0].active,
      message: rows[0].active ? 'Müşteri hesabı yeniden etkinleştirildi.' : 'Müşteri hesabı pasife alındı ve açık oturumları kapatıldı.',
    });
  } catch (error) {
    console.error('Admin customer status error:', error.message);
    res.status(500).json({ message: 'Hesap durumu güncellenemedi.' });
  }
});

module.exports = router;
