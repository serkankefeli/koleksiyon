const express = require('express');
const router = express.Router();
const pool = require('../db');
const { authenticate, requireAdmin } = require('../middleware/auth');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.post('/', async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const variantId = req.body.variantId;
  if (!variantId || !EMAIL_RE.test(email) || email.length > 254) {
    return res.status(400).json({ message: 'Geçerli varyant ve e-posta adresi gereklidir.' });
  }

  try {
    const { rows } = await pool.query(
      `SELECT pv.id, pv.stock, pv.active, p.active AS product_active
       FROM product_variants pv JOIN products p ON p.id=pv.product_id
       WHERE pv.id=$1`,
      [variantId]
    );
    const variant = rows[0];
    if (!variant || !variant.active || !variant.product_active) {
      return res.status(404).json({ message: 'Ürün varyantı bulunamadı.' });
    }
    if (variant.stock > 0) return res.status(409).json({ message: 'Bu ürün şu anda stokta.' });

    await pool.query(
      `INSERT INTO stock_notifications (variant_id, email, notified)
       VALUES ($1,$2,false)
       ON CONFLICT (variant_id, email)
       DO UPDATE SET notified=false, created_at=NOW()`,
      [variantId, email]
    );
    res.status(201).json({ message: 'Ürün stoğa girdiğinde e-posta göndereceğiz.' });
  } catch (err) {
    console.error('Stock notification POST error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

router.get('/', authenticate, requireAdmin, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT sn.id, sn.email, sn.notified, sn.created_at,
              pv.id AS variant_id, pv.sku, pv.stock, pv.attribute_values,
              p.id AS product_id, p.name AS product_name
       FROM stock_notifications sn
       JOIN product_variants pv ON pv.id=sn.variant_id
       JOIN products p ON p.id=pv.product_id
       ORDER BY sn.created_at DESC
       LIMIT 500`
    );
    res.json(rows.map(row => ({
      id: row.id,
      email: row.email,
      notified: row.notified,
      createdAt: row.created_at,
      variantId: row.variant_id,
      sku: row.sku,
      stock: row.stock,
      productId: row.product_id,
      productName: row.product_name,
      variantLabel: Object.values(row.attribute_values || {}).filter(Boolean).join(' / '),
    })));
  } catch (err) {
    console.error('Stock notifications GET error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

module.exports = router;
