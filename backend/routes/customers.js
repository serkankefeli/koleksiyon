const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const pool = require('../db');
const { authenticate, requireCustomer } = require('../middleware/auth');
const { mapUser } = require('../utils/mappers');
const { CATALOG_QUERY, mapCatalogProduct } = require('./catalog');

router.use(authenticate, requireCustomer);

function mapAddress(a) {
  return {
    id: a.id, label: a.label, recipientName: a.recipient_name, phone: a.phone,
    address: a.address, city: a.city, district: a.district, isDefault: a.is_default,
  };
}

// ─── Profil ────────────────────────────────────────────────────────────────
router.get('/profile', async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM users WHERE id=$1', [req.user.id]);
  if (!rows.length) return res.status(404).json({ message: 'Kullanıcı bulunamadı.' });
  res.json(mapUser(rows[0]));
});

router.put('/profile', async (req, res) => {
  try {
    const { name, phone } = req.body;
    const sets = []; const vals = []; let idx = 1;
    if (name !== undefined) { sets.push(`name=$${idx++}`); vals.push(name); }
    if (phone !== undefined) { sets.push(`phone=$${idx++}`); vals.push(phone); }
    if (!sets.length) return res.status(400).json({ message: 'Güncellenecek alan yok.' });

    vals.push(req.user.id);
    const { rows } = await pool.query(`UPDATE users SET ${sets.join(', ')} WHERE id=$${idx} RETURNING *`, vals);
    res.json(mapUser(rows[0]));
  } catch (err) {
    console.error('Profile PUT error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

router.put('/profile/password', async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) return res.status(400).json({ message: 'Mevcut ve yeni şifre zorunludur.' });
    if (newPassword.length < 6) return res.status(400).json({ message: 'Yeni şifre en az 6 karakter olmalıdır.' });

    const { rows } = await pool.query('SELECT * FROM users WHERE id=$1', [req.user.id]);
    const match = await bcrypt.compare(currentPassword, rows[0].password);
    if (!match) return res.status(401).json({ message: 'Mevcut şifre hatalı.' });

    const hash = await bcrypt.hash(newPassword, 12);
    await pool.query('UPDATE users SET password=$1 WHERE id=$2', [hash, req.user.id]);
    res.json({ message: 'Şifre güncellendi.' });
  } catch (err) {
    console.error('Password PUT error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

// ─── Adres defteri ───────────────────────────────────────────────────────────
router.get('/addresses', async (req, res) => {
  const { rows } = await pool.query(
    'SELECT * FROM customer_addresses WHERE customer_id=$1 ORDER BY is_default DESC, created_at DESC',
    [req.user.id]
  );
  res.json(rows.map(mapAddress));
});

router.post('/addresses', async (req, res) => {
  try {
    const { label, recipientName, phone, address, city, district, isDefault } = req.body;
    if (!recipientName || !phone || !address || !city)
      return res.status(400).json({ message: 'Alıcı adı, telefon, adres ve şehir zorunludur.' });

    if (isDefault) await pool.query('UPDATE customer_addresses SET is_default=false WHERE customer_id=$1', [req.user.id]);

    const { rows } = await pool.query(
      `INSERT INTO customer_addresses (customer_id, label, recipient_name, phone, address, city, district, is_default)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [req.user.id, label || 'Ev', recipientName, phone, address, city, district || '', !!isDefault]
    );
    res.status(201).json(mapAddress(rows[0]));
  } catch (err) {
    console.error('Address POST error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

router.put('/addresses/:id', async (req, res) => {
  try {
    const { rows: existing } = await pool.query('SELECT * FROM customer_addresses WHERE id=$1 AND customer_id=$2', [req.params.id, req.user.id]);
    if (!existing.length) return res.status(404).json({ message: 'Adres bulunamadı.' });

    const { label, recipientName, phone, address, city, district, isDefault } = req.body;
    if (isDefault) await pool.query('UPDATE customer_addresses SET is_default=false WHERE customer_id=$1', [req.user.id]);

    const sets = []; const vals = []; let idx = 1;
    if (label !== undefined) { sets.push(`label=$${idx++}`); vals.push(label); }
    if (recipientName !== undefined) { sets.push(`recipient_name=$${idx++}`); vals.push(recipientName); }
    if (phone !== undefined) { sets.push(`phone=$${idx++}`); vals.push(phone); }
    if (address !== undefined) { sets.push(`address=$${idx++}`); vals.push(address); }
    if (city !== undefined) { sets.push(`city=$${idx++}`); vals.push(city); }
    if (district !== undefined) { sets.push(`district=$${idx++}`); vals.push(district); }
    if (isDefault !== undefined) { sets.push(`is_default=$${idx++}`); vals.push(!!isDefault); }
    if (!sets.length) return res.json(mapAddress(existing[0]));

    vals.push(req.params.id);
    const { rows } = await pool.query(`UPDATE customer_addresses SET ${sets.join(', ')} WHERE id=$${idx} RETURNING *`, vals);
    res.json(mapAddress(rows[0]));
  } catch (err) {
    console.error('Address PUT error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

router.delete('/addresses/:id', async (req, res) => {
  const { rowCount } = await pool.query('DELETE FROM customer_addresses WHERE id=$1 AND customer_id=$2', [req.params.id, req.user.id]);
  if (!rowCount) return res.status(404).json({ message: 'Adres bulunamadı.' });
  res.json({ message: 'Silindi.' });
});

// ─── Siparişlerim ────────────────────────────────────────────────────────────
function mapOrder(o) {
  return {
    id: o.id, orderNumber: o.order_number,
    subtotal: Number(o.subtotal), shippingFee: Number(o.shipping_fee), discountAmount: Number(o.discount_amount),
    total: Number(o.total), couponCode: o.coupon_code,
    paymentStatus: o.payment_status, fulfillmentStatus: o.fulfillment_status,
    createdAt: o.created_at, paidAt: o.paid_at,
  };
}

router.get('/orders', async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM orders WHERE customer_id=$1 ORDER BY created_at DESC', [req.user.id]);
  res.json(rows.map(mapOrder));
});

router.get('/orders/:id', async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM orders WHERE id=$1 AND customer_id=$2', [req.params.id, req.user.id]);
  if (!rows.length) return res.status(404).json({ message: 'Sipariş bulunamadı.' });

  const { rows: items } = await pool.query('SELECT * FROM order_items WHERE order_id=$1', [req.params.id]);
  res.json({
    ...mapOrder(rows[0]),
    shippingAddress: rows[0].shipping_address, shippingCity: rows[0].shipping_city, shippingDistrict: rows[0].shipping_district,
    items: items.map(i => ({
      productName: i.product_name, variantLabel: i.variant_label, sku: i.sku,
      unitPrice: Number(i.unit_price), quantity: i.quantity, lineTotal: Number(i.line_total),
    })),
  });
});

// ─── Favoriler / İstek Listesi ───────────────────────────────────────────────
router.get('/wishlist', async (req, res) => {
  try {
    const { rows } = await pool.query(
      `${CATALOG_QUERY} JOIN wishlist_items w ON w.product_id = p.id
       WHERE w.customer_id=$1 ORDER BY w.created_at DESC`,
      [req.user.id]
    );
    res.json(rows.map(mapCatalogProduct));
  } catch (err) {
    console.error('Wishlist GET error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

router.get('/wishlist/ids', async (req, res) => {
  const { rows } = await pool.query('SELECT product_id FROM wishlist_items WHERE customer_id=$1', [req.user.id]);
  res.json(rows.map(r => r.product_id));
});

router.post('/wishlist', async (req, res) => {
  try {
    const { productId } = req.body;
    if (!productId) return res.status(400).json({ message: 'Ürün gereklidir.' });
    await pool.query(
      'INSERT INTO wishlist_items (customer_id, product_id) VALUES ($1,$2) ON CONFLICT DO NOTHING',
      [req.user.id, productId]
    );
    res.status(201).json({ message: 'Favorilere eklendi.' });
  } catch (err) {
    console.error('Wishlist POST error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

router.delete('/wishlist/:productId', async (req, res) => {
  await pool.query('DELETE FROM wishlist_items WHERE customer_id=$1 AND product_id=$2', [req.user.id, req.params.productId]);
  res.json({ message: 'Favorilerden kaldırıldı.' });
});

module.exports = router;
