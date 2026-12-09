const express = require('express');
const router = express.Router();
const pool = require('../db');
const { authenticate, requireAdmin, requireCustomer } = require('../middleware/auth');

router.use(authenticate);

function mapReturn(row) {
  return {
    id: row.id,
    orderId: row.order_id,
    orderNumber: row.order_number,
    customerId: row.customer_id,
    customerName: row.customer_name,
    customerEmail: row.customer_email,
    reason: row.reason,
    status: row.status,
    adminNote: row.admin_note,
    orderTotal: row.order_total != null ? Number(row.order_total) : null,
    paymentStatus: row.payment_status,
    fulfillmentStatus: row.fulfillment_status,
    refundStatus: row.refund_status || 'none',
    refundAmount: row.refund_amount != null ? Number(row.refund_amount) : null,
    refundedAt: row.refunded_at,
    customerPhone: row.customer_phone,
    shippingAddress: row.shipping_address,
    shippingCity: row.shipping_city,
    shippingDistrict: row.shipping_district,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function canTransitionReturn(current, next) {
  const transitions = {
    pending: new Set(['pending', 'approved', 'rejected']),
    approved: new Set(['approved', 'completed', 'rejected']),
    rejected: new Set(['rejected']),
    completed: new Set(['completed']),
  };
  return transitions[current]?.has(next) === true;
}

router.get('/mine', requireCustomer, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT rr.*, o.order_number, o.customer_name, o.customer_email,
              o.total AS order_total, o.payment_status, o.fulfillment_status,
              o.refund_status, o.refund_amount, o.refunded_at
       FROM return_requests rr
       JOIN orders o ON o.id=rr.order_id
       WHERE rr.customer_id=$1
       ORDER BY rr.created_at DESC`,
      [req.user.id]
    );
    res.json(rows.map(mapReturn));
  } catch (err) {
    console.error('Customer returns GET error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

router.post('/', requireCustomer, async (req, res) => {
  const reason = String(req.body.reason || '').trim();
  if (!req.body.orderId || reason.length < 10) {
    return res.status(400).json({ message: 'Sipariş ve en az 10 karakterlik iade nedeni gereklidir.' });
  }
  if (reason.length > 1000) return res.status(400).json({ message: 'İade nedeni en fazla 1000 karakter olabilir.' });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows: orderRows } = await client.query(
      'SELECT * FROM orders WHERE id=$1 AND customer_id=$2 FOR UPDATE',
      [req.body.orderId, req.user.id]
    );
    const order = orderRows[0];
    if (!order) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Sipariş bulunamadı.' });
    }
    if (order.payment_status !== 'paid' || order.fulfillment_status === 'cancelled') {
      await client.query('ROLLBACK');
      return res.status(409).json({ message: 'Bu sipariş için iade talebi oluşturulamaz.' });
    }

    const { rows: existing } = await client.query(
      `SELECT id FROM return_requests
       WHERE order_id=$1 AND customer_id=$2 AND status IN ('pending','approved')`,
      [order.id, req.user.id]
    );
    if (existing.length) {
      await client.query('ROLLBACK');
      return res.status(409).json({ message: 'Bu sipariş için zaten açık bir iade talebi var.' });
    }

    const { rows } = await client.query(
      `INSERT INTO return_requests (order_id, customer_id, reason)
       VALUES ($1,$2,$3)
       RETURNING *`,
      [order.id, req.user.id, reason]
    );
    await client.query('COMMIT');
    res.status(201).json(mapReturn({
      ...rows[0],
      order_number: order.order_number,
      customer_name: order.customer_name,
      customer_email: order.customer_email,
    }));
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Customer return POST error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  } finally {
    client.release();
  }
});

router.get('/', requireAdmin, async (req, res) => {
  try {
    const { status } = req.query;
    const params = [];
    const where = status ? 'WHERE rr.status=$1' : '';
    if (status) params.push(status);
    const { rows } = await pool.query(
      `SELECT rr.*, o.order_number, o.customer_name, o.customer_email,
              o.customer_phone, o.total AS order_total, o.payment_status,
              o.fulfillment_status, o.refund_status, o.refund_amount, o.refunded_at
       FROM return_requests rr
       JOIN orders o ON o.id=rr.order_id
       ${where}
       ORDER BY rr.created_at DESC`,
      params
    );
    res.json(rows.map(mapReturn));
  } catch (err) {
    console.error('Admin returns GET error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

router.get('/:id', requireAdmin, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT rr.*, o.order_number, o.customer_name, o.customer_email,
              o.customer_phone, o.shipping_address, o.shipping_city, o.shipping_district,
              o.total AS order_total, o.payment_status, o.fulfillment_status,
              o.refund_status, o.refund_amount, o.refunded_at
       FROM return_requests rr
       JOIN orders o ON o.id=rr.order_id
       WHERE rr.id=$1`,
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ message: 'İade talebi bulunamadı.' });
    const { rows: items } = await pool.query(
      `SELECT oi.id, oi.product_name, oi.variant_label, oi.quantity, oi.unit_price, oi.line_total,
              oi.variant_id, pi.url AS image_url
       FROM order_items oi
       LEFT JOIN LATERAL (
         SELECT url FROM product_images
         WHERE product_id=oi.product_id AND media_type='image'
         ORDER BY is_primary DESC, sort_order ASC LIMIT 1
       ) pi ON true
       WHERE oi.order_id=$1
       ORDER BY oi.id`,
      [rows[0].order_id]
    );
    res.json({
      ...mapReturn(rows[0]),
      items: items.map(item => ({
        id: item.id,
        productName: item.product_name,
        variantLabel: item.variant_label,
        quantity: item.quantity,
        unitPrice: Number(item.unit_price),
        lineTotal: Number(item.line_total),
        variantId: item.variant_id,
        imageUrl: item.image_url,
      })),
    });
  } catch (err) {
    console.error('Admin return detail GET error:', err.message);
    res.status(500).json({ message: 'İade talebi detayı yüklenemedi.' });
  }
});

router.put('/:id', requireAdmin, async (req, res) => {
  const allowed = new Set(['pending', 'approved', 'rejected', 'completed']);
  const status = req.body.status;
  const adminNote = String(req.body.adminNote || '').trim().slice(0, 1000);
  if (!allowed.has(status)) return res.status(400).json({ message: 'Geçersiz iade durumu.' });

  if (status === 'rejected' && adminNote.length < 5) {
    return res.status(400).json({ message: 'Reddedilen talepler için müşteriye gösterilecek bir açıklama girin.' });
  }

  try {
    const { rows: currentRows } = await pool.query('SELECT * FROM return_requests WHERE id=$1', [req.params.id]);
    if (!currentRows.length) return res.status(404).json({ message: 'İade talebi bulunamadı.' });
    const current = currentRows[0];
    if (!canTransitionReturn(current.status, status)) {
      return res.status(409).json({ message: 'Tamamlanmış veya reddedilmiş iade talebi geriye alınamaz.' });
    }
    if (status === 'completed') {
      const { rows: orderStatusRows } = await pool.query(
        'SELECT payment_status, refund_status FROM orders WHERE id=$1',
        [current.order_id]
      );
      const order = orderStatusRows[0];
      if (order?.payment_status !== 'refunded' && order?.refund_status !== 'completed') {
        return res.status(409).json({ message: 'Talebi tamamlamadan önce ödeme iadesini sonuçlandırın.' });
      }
    }
    const { rows } = await pool.query(
      `UPDATE return_requests
       SET status=$2, admin_note=$3, updated_at=NOW()
       WHERE id=$1
       RETURNING *`,
      [req.params.id, status, adminNote]
    );
    if (!rows.length) return res.status(404).json({ message: 'İade talebi bulunamadı.' });
    const { rows: orderRows } = await pool.query(
      `SELECT order_number, customer_name, customer_email, customer_phone,
              total AS order_total, payment_status, fulfillment_status,
              refund_status, refund_amount, refunded_at
       FROM orders WHERE id=$1`,
      [rows[0].order_id]
    );
    res.json(mapReturn({ ...rows[0], ...orderRows[0] }));
  } catch (err) {
    console.error('Admin return PUT error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

module.exports = router;
module.exports._test = { canTransitionReturn };
