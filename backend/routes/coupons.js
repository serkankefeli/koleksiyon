const express = require('express');
const router = express.Router();
const pool = require('../db');
const { authenticate, requireAdmin } = require('../middleware/auth');

function mapCoupon(c) {
  return {
    id: c.id, code: c.code, type: c.type, value: Number(c.value),
    minSubtotal: Number(c.min_subtotal), maxUses: c.max_uses, usedCount: c.used_count,
    active: c.active, startsAt: c.starts_at, expiresAt: c.expires_at, createdAt: c.created_at,
  };
}

// ─── POST /api/coupons/validate — public, checkout formunda anlık geri bildirim (advisory) ──
router.post('/validate', async (req, res) => {
  try {
    const { code, subtotal } = req.body;
    if (!code) return res.status(400).json({ valid: false, message: 'Kupon kodu gereklidir.' });

    const { rows } = await pool.query('SELECT * FROM coupons WHERE code=$1', [String(code).trim().toUpperCase()]);
    const coupon = rows[0];
    const now = new Date();
    const sub = Number(subtotal) || 0;

    if (!coupon) return res.json({ valid: false, message: 'Kupon kodu bulunamadı.' });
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

router.get('/', async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM coupons ORDER BY created_at DESC');
  res.json(rows.map(mapCoupon));
});

router.post('/', async (req, res) => {
  try {
    const { code, type, value, minSubtotal, maxUses, active, startsAt, expiresAt } = req.body;
    if (!code || !type || value == null) return res.status(400).json({ message: 'Kod, tür ve değer zorunludur.' });
    if (!['percentage', 'fixed'].includes(type)) return res.status(400).json({ message: 'Geçersiz kupon türü.' });
    if (!Number.isFinite(Number(value)) || Number(value) <= 0 || (type === 'percentage' && Number(value) > 100)) {
      return res.status(400).json({ message: 'Kupon değeri geçersiz.' });
    }
    if (Number(minSubtotal || 0) < 0 || (maxUses != null && (!Number.isInteger(Number(maxUses)) || Number(maxUses) < 1))) {
      return res.status(400).json({ message: 'Minimum tutar veya kullanım limiti geçersiz.' });
    }

    const { rows } = await pool.query(
      `INSERT INTO coupons (code, type, value, min_subtotal, max_uses, active, starts_at, expires_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [String(code).trim().toUpperCase(), type, value, minSubtotal || 0, maxUses || null, active !== false, startsAt || null, expiresAt || null]
    );
    res.status(201).json(mapCoupon(rows[0]));
  } catch (err) {
    console.error('Coupon POST error:', err.message);
    if (err.code === '23505') return res.status(409).json({ message: 'Bu kupon kodu zaten kullanılıyor.' });
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const { code, type, value, minSubtotal, maxUses, active, startsAt, expiresAt } = req.body;
    const { rows: currentRows } = await pool.query('SELECT type, value FROM coupons WHERE id=$1', [req.params.id]);
    if (!currentRows.length) return res.status(404).json({ message: 'Kupon bulunamadı.' });
    const effectiveType = type ?? currentRows[0].type;
    const effectiveValue = value ?? currentRows[0].value;
    if (!['percentage', 'fixed'].includes(effectiveType)) {
      return res.status(400).json({ message: 'Geçersiz kupon türü.' });
    }
    if (!Number.isFinite(Number(effectiveValue)) || Number(effectiveValue) <= 0 || (effectiveType === 'percentage' && Number(effectiveValue) > 100)) {
      return res.status(400).json({ message: 'Kupon değeri geçersiz.' });
    }
    if ((minSubtotal !== undefined && Number(minSubtotal) < 0)
      || (maxUses !== undefined && maxUses != null && maxUses !== ''
        && (!Number.isInteger(Number(maxUses)) || Number(maxUses) < 1))) {
      return res.status(400).json({ message: 'Minimum tutar veya kullanım limiti geçersiz.' });
    }
    const sets = []; const vals = []; let idx = 1;
    if (code !== undefined) { sets.push(`code=$${idx++}`); vals.push(String(code).trim().toUpperCase()); }
    if (type !== undefined) { sets.push(`type=$${idx++}`); vals.push(type); }
    if (value !== undefined) { sets.push(`value=$${idx++}`); vals.push(value); }
    if (minSubtotal !== undefined) { sets.push(`min_subtotal=$${idx++}`); vals.push(minSubtotal); }
    if (maxUses !== undefined) { sets.push(`max_uses=$${idx++}`); vals.push(maxUses || null); }
    if (active !== undefined) { sets.push(`active=$${idx++}`); vals.push(!!active); }
    if (startsAt !== undefined) { sets.push(`starts_at=$${idx++}`); vals.push(startsAt || null); }
    if (expiresAt !== undefined) { sets.push(`expires_at=$${idx++}`); vals.push(expiresAt || null); }
    if (!sets.length) return res.status(400).json({ message: 'Güncellenecek alan yok.' });

    vals.push(req.params.id);
    const { rows } = await pool.query(`UPDATE coupons SET ${sets.join(', ')} WHERE id=$${idx} RETURNING *`, vals);
    if (!rows.length) return res.status(404).json({ message: 'Kupon bulunamadı.' });
    res.json(mapCoupon(rows[0]));
  } catch (err) {
    console.error('Coupon PUT error:', err.message);
    if (err.code === '23505') return res.status(409).json({ message: 'Bu kupon kodu zaten kullanılıyor.' });
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

router.delete('/:id', async (req, res) => {
  const { rowCount } = await pool.query('DELETE FROM coupons WHERE id=$1', [req.params.id]);
  if (!rowCount) return res.status(404).json({ message: 'Kupon bulunamadı.' });
  res.json({ message: 'Silindi.' });
});

module.exports = router;
