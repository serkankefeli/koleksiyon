const express = require('express');
const router = express.Router();
const pool = require('../db');
const { authenticate, requireAdmin } = require('../middleware/auth');
const { notifyStockAvailability } = require('../services/stockNotification');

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
              p.id AS product_id, p.name AS product_name, p.slug AS product_slug,
              p.active AS product_active, pv.active AS variant_active,
              pi.url AS image_url
       FROM stock_notifications sn
       JOIN product_variants pv ON pv.id=sn.variant_id
       JOIN products p ON p.id=pv.product_id
       LEFT JOIN LATERAL (
         SELECT url FROM product_images
         WHERE product_id=p.id AND media_type='image'
         ORDER BY is_primary DESC, sort_order ASC LIMIT 1
       ) pi ON true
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
      productSlug: row.product_slug,
      imageUrl: row.image_url,
      productActive: row.product_active,
      variantActive: row.variant_active,
      variantLabel: Object.values(row.attribute_values || {}).filter(Boolean).join(' / '),
      status: row.notified ? 'notified' : Number(row.stock) > 0 && row.product_active && row.variant_active ? 'ready' : 'waiting',
    })));
  } catch (err) {
    console.error('Stock notifications GET error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

router.post('/notify/:variantId', authenticate, requireAdmin, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT pv.stock, pv.active AS variant_active, p.active AS product_active
       FROM product_variants pv JOIN products p ON p.id=pv.product_id
       WHERE pv.id=$1`,
      [req.params.variantId]
    );
    if (!rows.length) return res.status(404).json({ message: 'Ürün varyantı bulunamadı.' });
    if (Number(rows[0].stock) <= 0 || !rows[0].variant_active || !rows[0].product_active) {
      return res.status(409).json({ message: 'Bildirim göndermek için ürün aktif ve stok adedi sıfırdan büyük olmalıdır.' });
    }
    const result = await notifyStockAvailability(req.params.variantId);
    res.json({
      ...result,
      message: result.sent
        ? `${result.sent} müşteriye stok e-postası gönderildi.`
        : result.found
          ? 'E-posta gönderilemedi. SMTP ayarlarını kontrol edin.'
          : 'Bu varyant için bekleyen bildirim bulunmuyor.',
    });
  } catch (err) {
    console.error('Manual stock notification error:', err.message);
    res.status(500).json({ message: 'Stok bildirimi gönderilemedi.' });
  }
});

router.delete('/notified', authenticate, requireAdmin, async (req, res) => {
  try {
    const result = await pool.query('DELETE FROM stock_notifications WHERE notified=true');
    res.json({ deleted: result.rowCount || 0 });
  } catch (err) {
    console.error('Stock notifications cleanup error:', err.message);
    res.status(500).json({ message: 'Gönderilmiş bildirimler temizlenemedi.' });
  }
});

router.delete('/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const result = await pool.query('DELETE FROM stock_notifications WHERE id=$1', [req.params.id]);
    if (!result.rowCount) return res.status(404).json({ message: 'Bildirim kaydı bulunamadı.' });
    res.status(204).end();
  } catch (err) {
    console.error('Stock notification DELETE error:', err.message);
    res.status(500).json({ message: 'Bildirim kaydı silinemedi.' });
  }
});

module.exports = router;
