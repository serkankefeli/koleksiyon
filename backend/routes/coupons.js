const express = require('express');
const router = express.Router();
const pool = require('../db');
const { authenticate, requireAdmin } = require('../middleware/auth');
const { canCustomerUseCoupon, hasCustomerReachedCouponLimit } = require('../services/couponAccess');

function mapCoupon(c) {
  return {
    id: c.id, code: c.code, type: c.type, value: Number(c.value),
    minSubtotal: Number(c.min_subtotal), maxUses: c.max_uses, usedCount: c.used_count,
    perCustomerLimit: c.per_customer_limit,
    active: c.active, scope: c.scope || 'public',
    startsAt: c.starts_at, expiresAt: c.expires_at, createdAt: c.created_at,
    customers: Array.isArray(c.customers) ? c.customers.filter(Boolean) : [],
  };
}

function normalizeCustomerIds(value) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter(id => typeof id === 'string' && id.length <= 100))].slice(0, 200);
}

function validateCouponInput(body, current = {}) {
  const type = body.type ?? current.type;
  const value = body.value ?? current.value;
  const scope = body.scope ?? current.scope ?? 'public';
  if (!['percentage', 'fixed'].includes(type)) return 'Geçersiz kupon türü.';
  if (!Number.isFinite(Number(value)) || Number(value) <= 0 || (type === 'percentage' && Number(value) > 100)) {
    return 'Kupon değeri geçersiz.';
  }
  if (!['public', 'assigned'].includes(scope)) return 'Geçersiz kupon kapsamı.';
  if (Number(body.minSubtotal ?? 0) < 0
      || (body.maxUses !== undefined && body.maxUses != null && body.maxUses !== ''
        && (!Number.isInteger(Number(body.maxUses)) || Number(body.maxUses) < 1))) {
    return 'Minimum tutar veya kullanım limiti geçersiz.';
  }
  if (body.perCustomerLimit !== undefined && body.perCustomerLimit != null && body.perCustomerLimit !== ''
      && (!Number.isInteger(Number(body.perCustomerLimit)) || Number(body.perCustomerLimit) < 1)) {
    return 'Kişi başı kullanım limiti geçersiz.';
  }
  if (scope === 'assigned' && normalizeCustomerIds(body.customerIds).length === 0 && body.customerIds !== undefined) {
    return 'Seçili müşteriler kuponu için en az bir müşteri seçin.';
  }
  return null;
}

async function replaceAssignments(client, couponId, scope, customerIds) {
  await client.query('DELETE FROM coupon_assignments WHERE coupon_id=$1', [couponId]);
  if (scope !== 'assigned') return;
  for (const customerId of normalizeCustomerIds(customerIds)) {
    await client.query(
      `INSERT INTO coupon_assignments (coupon_id, customer_id)
       SELECT $1, id FROM users WHERE id=$2 AND role='customer'
       ON CONFLICT DO NOTHING`,
      [couponId, customerId]
    );
  }
  const result = await client.query('SELECT COUNT(*)::int AS count FROM coupon_assignments WHERE coupon_id=$1', [couponId]);
  if (!result.rows[0].count) throw Object.assign(new Error('Geçerli bir müşteri seçilmedi.'), { status: 400 });
}

router.post('/validate', async (req, res) => {
  try {
    const { code, subtotal } = req.body;
    if (!code) return res.status(400).json({ valid: false, message: 'Kupon kodu gereklidir.' });

    const { rows } = await pool.query('SELECT * FROM coupons WHERE code=$1', [String(code).trim().toUpperCase()]);
    const coupon = rows[0];
    const now = new Date();
    const sub = Number(subtotal) || 0;
    const customerId = req.user?.role === 'customer' ? req.user.id : null;
    const assignedToCustomer = await canCustomerUseCoupon(pool, coupon, customerId);
    const customerLimitReached = await hasCustomerReachedCouponLimit(pool, coupon, customerId);

    if (!coupon || !assignedToCustomer) return res.json({ valid: false, message: 'Kupon kodu bulunamadı.' });
    if (customerLimitReached) return res.json({ valid: false, message: customerId ? 'Bu kupon için kullanım hakkınızı doldurdunuz.' : 'Bu kuponu kullanmak için hesabınıza giriş yapın.' });
    if (!coupon.active) return res.json({ valid: false, message: 'Bu kupon artık aktif değil.' });
    if (coupon.starts_at && new Date(coupon.starts_at) > now) return res.json({ valid: false, message: 'Bu kupon henüz geçerli değil.' });
    if (coupon.expires_at && new Date(coupon.expires_at) <= now) return res.json({ valid: false, message: 'Bu kuponun süresi dolmuş.' });
    if (coupon.max_uses != null && coupon.used_count >= coupon.max_uses) return res.json({ valid: false, message: 'Bu kupon kullanım limitine ulaştı.' });
    if (sub < Number(coupon.min_subtotal)) return res.json({ valid: false, message: `Bu kupon için minimum sepet tutarı ₺${Number(coupon.min_subtotal).toLocaleString('tr-TR')}.` });

    const discountAmount = coupon.type === 'percentage'
      ? Math.min(Math.round(sub * (Number(coupon.value) / 100) * 100) / 100, sub)
      : Math.min(Number(coupon.value), sub);

    res.json({ valid: true, code: coupon.code, type: coupon.type, value: Number(coupon.value), discountAmount });
  } catch (err) {
    console.error('Coupon validate error:', err.message);
    res.status(500).json({ valid: false, message: 'Sunucu hatası.' });
  }
});

router.use(authenticate, requireAdmin);

router.get('/customers', async (req, res) => {
  const { rows } = await pool.query(
    `SELECT id, name, email, active, created_at
     FROM users WHERE role='customer'
     ORDER BY active DESC, name ASC LIMIT 500`
  );
  res.json(rows.map(row => ({
    id: row.id, name: row.name, email: row.email, active: row.active, createdAt: row.created_at,
  })));
});

router.get('/', async (req, res) => {
  const { rows } = await pool.query(
    `SELECT c.*,
       COALESCE(
         json_agg(json_build_object('id', u.id, 'name', u.name, 'email', u.email))
         FILTER (WHERE u.id IS NOT NULL), '[]'
       ) AS customers
     FROM coupons c
     LEFT JOIN coupon_assignments ca ON ca.coupon_id=c.id
     LEFT JOIN users u ON u.id=ca.customer_id
     GROUP BY c.id
     ORDER BY c.created_at DESC`
  );
  res.json(rows.map(mapCoupon));
});

router.get('/:id/usages', async (req, res) => {
  const { rows } = await pool.query(
    `SELECT cu.id, cu.created_at, u.name, u.email, o.order_number, o.total, o.payment_status
     FROM coupon_usages cu
     JOIN users u ON u.id=cu.customer_id
     JOIN orders o ON o.id=cu.order_id
     WHERE cu.coupon_id=$1
     ORDER BY cu.created_at DESC
     LIMIT 500`,
    [req.params.id]
  );
  res.json(rows.map(row => ({
    id: row.id,
    customerName: row.name,
    customerEmail: row.email,
    orderNumber: row.order_number,
    orderTotal: Number(row.total),
    paymentStatus: row.payment_status,
    createdAt: row.created_at,
  })));
});

router.post('/', async (req, res) => {
  const client = await pool.connect();
  try {
    const { code, type, value, minSubtotal, maxUses, perCustomerLimit, active, scope = 'public', customerIds, startsAt, expiresAt } = req.body;
    if (!code || !type || value == null) return res.status(400).json({ message: 'Kod, tür ve değer zorunludur.' });
    const validationError = validateCouponInput(req.body);
    if (validationError) return res.status(400).json({ message: validationError });

    await client.query('BEGIN');
    const { rows } = await client.query(
      `INSERT INTO coupons (code, type, value, min_subtotal, max_uses, per_customer_limit, active, scope, starts_at, expires_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
      [String(code).trim().toUpperCase(), type, value, minSubtotal || 0, maxUses || null, perCustomerLimit || null, active !== false, scope, startsAt || null, expiresAt || null]
    );
    await replaceAssignments(client, rows[0].id, scope, customerIds);
    await client.query('COMMIT');
    res.status(201).json(mapCoupon({ ...rows[0], customers: [] }));
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Coupon POST error:', err.message);
    if (err.code === '23505') return res.status(409).json({ message: 'Bu kupon kodu zaten kullanılıyor.' });
    res.status(err.status || 500).json({ message: err.status ? err.message : 'Sunucu hatası.' });
  } finally {
    client.release();
  }
});

router.put('/:id', async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows: currentRows } = await client.query('SELECT * FROM coupons WHERE id=$1 FOR UPDATE', [req.params.id]);
    if (!currentRows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Kupon bulunamadı.' });
    }
    const validationError = validateCouponInput(req.body, currentRows[0]);
    if (validationError) {
      await client.query('ROLLBACK');
      return res.status(400).json({ message: validationError });
    }

    const { code, type, value, minSubtotal, maxUses, perCustomerLimit, active, scope, customerIds, startsAt, expiresAt } = req.body;
    const sets = []; const vals = []; let idx = 1;
    if (code !== undefined) { sets.push(`code=$${idx++}`); vals.push(String(code).trim().toUpperCase()); }
    if (type !== undefined) { sets.push(`type=$${idx++}`); vals.push(type); }
    if (value !== undefined) { sets.push(`value=$${idx++}`); vals.push(value); }
    if (minSubtotal !== undefined) { sets.push(`min_subtotal=$${idx++}`); vals.push(minSubtotal); }
    if (maxUses !== undefined) { sets.push(`max_uses=$${idx++}`); vals.push(maxUses || null); }
    if (perCustomerLimit !== undefined) { sets.push(`per_customer_limit=$${idx++}`); vals.push(perCustomerLimit || null); }
    if (active !== undefined) { sets.push(`active=$${idx++}`); vals.push(!!active); }
    if (scope !== undefined) { sets.push(`scope=$${idx++}`); vals.push(scope); }
    if (startsAt !== undefined) { sets.push(`starts_at=$${idx++}`); vals.push(startsAt || null); }
    if (expiresAt !== undefined) { sets.push(`expires_at=$${idx++}`); vals.push(expiresAt || null); }

    let coupon = currentRows[0];
    if (sets.length) {
      vals.push(req.params.id);
      const result = await client.query(`UPDATE coupons SET ${sets.join(', ')} WHERE id=$${idx} RETURNING *`, vals);
      coupon = result.rows[0];
    }
    if (scope !== undefined || customerIds !== undefined) {
      await replaceAssignments(client, coupon.id, coupon.scope, customerIds || []);
    }
    await client.query('COMMIT');
    res.json(mapCoupon({ ...coupon, customers: [] }));
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Coupon PUT error:', err.message);
    if (err.code === '23505') return res.status(409).json({ message: 'Bu kupon kodu zaten kullanılıyor.' });
    res.status(err.status || 500).json({ message: err.status ? err.message : 'Sunucu hatası.' });
  } finally {
    client.release();
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const { rowCount } = await pool.query('DELETE FROM coupons WHERE id=$1', [req.params.id]);
    if (!rowCount) return res.status(404).json({ message: 'Kupon bulunamadı.' });
    res.json({ message: 'Kupon silindi.' });
  } catch (err) {
    if (err.code !== '23503') throw err;
    const { rowCount } = await pool.query('UPDATE coupons SET active=false WHERE id=$1', [req.params.id]);
    if (!rowCount) return res.status(404).json({ message: 'Kupon bulunamadı.' });
    res.json({ message: 'Kullanım geçmişi olan kupon silinmeden pasife alındı.', archived: true });
  }
});

module.exports = router;
