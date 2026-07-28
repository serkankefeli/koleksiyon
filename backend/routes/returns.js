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
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

router.get('/mine', requireCustomer, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT rr.*, o.order_number, o.customer_name, o.customer_email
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
      `SELECT rr.*, o.order_number, o.customer_name, o.customer_email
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

router.put('/:id', requireAdmin, async (req, res) => {
  const allowed = new Set(['pending', 'approved', 'rejected', 'completed']);
  const status = req.body.status;
  if (!allowed.has(status)) return res.status(400).json({ message: 'Geçersiz iade durumu.' });

  try {
    const { rows } = await pool.query(
      `UPDATE return_requests
       SET status=$2, admin_note=$3, updated_at=NOW()
       WHERE id=$1
       RETURNING *`,
      [req.params.id, status, String(req.body.adminNote || '').trim().slice(0, 1000)]
    );
    if (!rows.length) return res.status(404).json({ message: 'İade talebi bulunamadı.' });
    const { rows: orderRows } = await pool.query(
      'SELECT order_number, customer_name, customer_email FROM orders WHERE id=$1',
      [rows[0].order_id]
    );
    res.json(mapReturn({ ...rows[0], ...orderRows[0] }));
  } catch (err) {
    console.error('Admin return PUT error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

module.exports = router;
