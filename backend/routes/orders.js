const express = require('express');
const router = express.Router();
const pool = require('../db');
const { authenticate, requireAdmin } = require('../middleware/auth');
const { claimManualReconciliation, claimRefund, finalizeRefund, markRefundFailed } = require('../services/orderRefund');
const { cancelPayment, refundPayment } = require('../services/iyzicoRefund');
const { releaseOrderReservation } = require('../services/orderPayment');

router.use(authenticate, requireAdmin);

function mapOrder(o) {
  return {
    id: o.id, orderNumber: o.order_number,
    customerName: o.customer_name, customerEmail: o.customer_email, customerPhone: o.customer_phone,
    shippingAddress: o.shipping_address, shippingCity: o.shipping_city, shippingDistrict: o.shipping_district,
    subtotal: Number(o.subtotal), shippingFee: Number(o.shipping_fee), discountAmount: Number(o.discount_amount),
    couponCode: o.coupon_code, total: Number(o.total),
    paymentStatus: o.payment_status, fulfillmentStatus: o.fulfillment_status,
    carrier: o.carrier, trackingNumber: o.tracking_number, trackingUrl: o.tracking_url,
    shipmentStatus: o.shipment_status || 'pending', shipmentSyncedAt: o.shipment_synced_at,
    shippedAt: o.shipped_at, deliveredAt: o.delivered_at,
    iyzicoToken: o.iyzico_token, iyzicoPaymentId: o.iyzico_payment_id, note: o.note,
    refundStatus: o.refund_status || 'none', refundType: o.refund_type,
    refundAmount: o.refund_amount != null ? Number(o.refund_amount) : null,
    refundReference: o.refund_reference, refundError: o.refund_error,
    refundedAt: o.refunded_at, inventoryRestockedAt: o.inventory_restocked_at,
    createdAt: o.created_at, paidAt: o.paid_at, cancelledAt: o.cancelled_at,
  };
}

// GET /api/orders — filtreli/sayfalanmış liste
router.get('/', async (req, res) => {
  try {
    const { paymentStatus, fulfillmentStatus, search, page = '1', pageSize = '30' } = req.query;
    const conditions = [];
    const params = [];
    let idx = 1;

    if (paymentStatus) { conditions.push(`payment_status=$${idx++}`); params.push(paymentStatus); }
    if (fulfillmentStatus) { conditions.push(`fulfillment_status=$${idx++}`); params.push(fulfillmentStatus); }
    if (search) {
      conditions.push(`(order_number ILIKE $${idx} OR customer_email ILIKE $${idx} OR customer_name ILIKE $${idx})`);
      params.push(`%${search}%`); idx++;
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const countResult = await pool.query(`SELECT COUNT(*) FROM orders ${where}`, params);
    const total = parseInt(countResult.rows[0].count, 10);

    const limit = Math.min(parseInt(pageSize, 10) || 30, 100);
    const offset = (Math.max(parseInt(page, 10) || 1, 1) - 1) * limit;
    params.push(limit, offset);

    const { rows } = await pool.query(
      `SELECT * FROM orders ${where} ORDER BY created_at DESC LIMIT $${idx} OFFSET $${idx + 1}`,
      params
    );
    res.json({ orders: rows.map(mapOrder), total, page: parseInt(page, 10) || 1, pageSize: limit, totalPages: Math.ceil(total / limit) || 1 });
  } catch (err) {
    console.error('Orders GET error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

// GET /api/orders/stats/summary — admin satış ve stok özeti
router.get('/stats/summary', async (req, res) => {
  try {
    const lowStockThreshold = Math.max(0, Math.min(parseInt(req.query.lowStockThreshold, 10) || 5, 100));
    const [metricsResult, lowStockResult, recentResult] = await Promise.all([
      pool.query(
        `SELECT
           COUNT(*)::int AS total_orders,
           COUNT(*) FILTER (WHERE payment_status='paid')::int AS paid_orders,
           COUNT(*) FILTER (WHERE payment_status='pending')::int AS pending_orders,
           COALESCE(SUM(total) FILTER (WHERE payment_status='paid'), 0) AS paid_revenue,
           COALESCE(SUM(total) FILTER (
             WHERE payment_status='paid' AND paid_at >= CURRENT_DATE
           ), 0) AS today_revenue,
           COALESCE(SUM(total) FILTER (
             WHERE payment_status='paid' AND paid_at >= DATE_TRUNC('month', CURRENT_DATE)
           ), 0) AS month_revenue,
           COUNT(*) FILTER (WHERE payment_status='paid' AND fulfillment_status='processing')::int AS processing_orders,
           (SELECT COUNT(*)::int FROM users WHERE role='customer') AS customer_count,
           (SELECT COUNT(*)::int FROM wishlist_items) AS favorite_count,
           (SELECT COUNT(*)::int FROM product_reviews WHERE status='pending') AS pending_review_count
         FROM orders`
      ),
      pool.query(
        `SELECT pv.id, pv.sku, pv.stock, pv.attribute_values, p.id AS product_id, p.name AS product_name,
                COUNT(*) OVER()::int AS low_stock_count,
                COUNT(*) FILTER (WHERE pv.stock <= 0) OVER()::int AS out_of_stock_count
         FROM product_variants pv
         JOIN products p ON p.id=pv.product_id
         WHERE pv.active=true AND p.active=true AND pv.stock <= $1
         ORDER BY pv.stock ASC, p.name ASC
         LIMIT 12`,
        [lowStockThreshold]
      ),
      pool.query('SELECT * FROM orders ORDER BY created_at DESC LIMIT 8'),
    ]);

    const metrics = metricsResult.rows[0];
    const lowStockVariants = lowStockResult.rows.map(v => ({
      id: v.id,
      productId: v.product_id,
      productName: v.product_name,
      sku: v.sku,
      stock: v.stock,
      variantLabel: Object.values(v.attribute_values || {}).filter(Boolean).join(' / '),
    }));

    res.json({
      totalOrders: Number(metrics.total_orders),
      paidOrders: Number(metrics.paid_orders),
      pendingOrders: Number(metrics.pending_orders),
      paidRevenue: Number(metrics.paid_revenue),
      todayRevenue: Number(metrics.today_revenue),
      monthRevenue: Number(metrics.month_revenue),
      processingOrders: Number(metrics.processing_orders),
      customerCount: Number(metrics.customer_count),
      favoriteCount: Number(metrics.favorite_count),
      pendingReviewCount: Number(metrics.pending_review_count),
      lowStockCount: Number(lowStockResult.rows[0]?.low_stock_count || 0),
      outOfStockCount: Number(lowStockResult.rows[0]?.out_of_stock_count || 0),
      lowStockThreshold,
      lowStockVariants,
      recentOrders: recentResult.rows.map(mapOrder),
    });
  } catch (err) {
    console.error('Order summary stats error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM orders WHERE id=$1', [req.params.id]);
    if (!rows.length) return res.status(404).json({ message: 'Sipariş bulunamadı.' });

    const [{ rows: items }, { rows: shipmentEvents }] = await Promise.all([
      pool.query('SELECT * FROM order_items WHERE order_id=$1', [req.params.id]),
      pool.query('SELECT * FROM shipment_events WHERE order_id=$1 ORDER BY occurred_at DESC, id DESC', [req.params.id]),
    ]);
    res.json({
      ...mapOrder(rows[0]),
      items: items.map(i => ({
        id: i.id, variantId: i.variant_id, productName: i.product_name, variantLabel: i.variant_label,
        sku: i.sku, unitPrice: Number(i.unit_price), quantity: i.quantity, lineTotal: Number(i.line_total),
      })),
      shipmentEvents: shipmentEvents.map(event => ({
        id: event.id,
        status: event.status,
        description: event.description,
        location: event.location,
        source: event.source,
        occurredAt: event.occurred_at,
      })),
    });
  } catch (err) {
    console.error('Order GET error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

// POST /api/orders/:id/refund — aynı gün iptal veya tam iade
router.post('/:id/refund', async (req, res) => {
  const operation = req.body.operation;
  const restock = req.body.restock !== false;
  const reason = req.body.reason || 'buyer_request';
  const description = String(req.body.description || '').trim().slice(0, 500);

  try {
    const claim = await claimRefund(req.params.id, operation);
    const statusByReason = {
      not_found: 404,
      invalid_operation: 400,
      not_paid: 409,
      already_refunded: 409,
      processing: 409,
      manual_review: 409,
    };
    if (!claim.claimed) {
      const messages = {
        invalid_operation: 'İşlem türü cancel veya refund olmalıdır.',
        not_found: 'Sipariş bulunamadı.',
        not_paid: 'Yalnızca ödenmiş ve iyzico ödeme numarası bulunan siparişlerde işlem yapılabilir.',
        already_refunded: 'Bu sipariş daha önce iptal/iade edilmiş.',
        processing: 'Bu sipariş için devam eden bir iptal/iade işlemi var.',
        manual_review: 'Önceki işlem sonucu belirsiz. Mükerrer para hareketini önlemek için iyzico panelinden manuel kontrol gerekli.',
      };
      return res.status(statusByReason[claim.reason] || 409).json({
        message: messages[claim.reason] || 'İşlem başlatılamadı.',
        reason: claim.reason,
      });
    }

    const order = claim.order;
    let result;
    if (String(order.iyzico_payment_id).startsWith('DEMO-')) {
      result = {
        status: 'success',
        paymentId: order.iyzico_payment_id,
        price: Number(order.total),
        currency: order.currency,
        hostReference: `DEMO-${Date.now()}`,
      };
    } else if (operation === 'cancel') {
      result = await cancelPayment({
        paymentId: order.iyzico_payment_id,
        ip: req.ip,
        reason,
        description,
      });
    } else {
      result = await refundPayment({
        paymentId: order.iyzico_payment_id,
        price: order.total,
        currency: order.currency,
        ip: req.ip,
      });
    }

    await pool.query(
      'INSERT INTO payment_logs (type, data) VALUES ($1,$2::jsonb)',
      ['refund_result', JSON.stringify({
        orderId: order.id,
        orderNumber: order.order_number,
        operation,
        status: result?.status,
        errorCode: result?.errorCode,
        errorMessage: result?.errorMessage,
        paymentId: result?.paymentId,
        price: result?.price,
      })]
    ).catch(() => {});

    if (result?.status !== 'success') {
      const requiresManualReview = result?.partial === true;
      await markRefundFailed(order.id, result?.errorMessage || 'İyzico işlemi reddetti.', requiresManualReview);
      return res.status(422).json({
        message: requiresManualReview
          ? 'İadenin bazı kalemleri tamamlanmış olabilir. İyzico panelinden manuel kontrol gerekli.'
          : (result?.errorMessage || 'İyzico iptal/iade işlemini reddetti.'),
        retryable: result?.retryable === true,
        requiresManualReview,
      });
    }

    const finalized = await finalizeRefund(order.id, result, restock);
    if (!finalized.changed) {
      await markRefundFailed(order.id, `İyzico başarılı ancak yerel kayıt tamamlanamadı: ${finalized.reason}`, true);
      return res.status(409).json({
        message: 'İyzico işlemi başarılı görünüyor ancak sipariş kaydı kesinleştirilemedi. Manuel kontrol gerekli.',
        requiresManualReview: true,
      });
    }
    return res.json(mapOrder(finalized.order));
  } catch (err) {
    console.error('Order refund error:', err.message);
    // Ağ hatasında tekrar denemek aynı iadeyi iki kez oluşturabilir; manuel kontrol zorunlu.
    await markRefundFailed(req.params.id, err.message, !err.configuration || err.partial === true).catch(() => {});
    res.status(err.configuration ? 503 : 502).json({
      message: err.configuration
        ? 'İyzico yapılandırması eksik.'
        : 'İyzico sonucu kesinleştirilemedi. Mükerrer işlem riskine karşı manuel kontrol gerekli.',
      requiresManualReview: !err.configuration,
    });
  }
});

// POST /api/orders/:id/refund/reconcile — iyzico panelinde doğrulanan belirsiz iadeyi kapat
router.post('/:id/refund/reconcile', async (req, res) => {
  if (req.body.confirmed !== true) {
    return res.status(400).json({ message: 'Manuel mutabakat için açık onay gereklidir.' });
  }
  const reference = String(req.body.reference || '').trim().slice(0, 200);
  if (!reference) return res.status(400).json({ message: 'İyzico panel referansı veya açıklaması gereklidir.' });

  try {
    const order = await claimManualReconciliation(req.params.id);
    if (!order) {
      return res.status(409).json({ message: 'Bu sipariş manuel mutabakat beklemiyor.' });
    }
    const finalized = await finalizeRefund(order.id, {
      status: 'success',
      price: Number(order.total),
      hostReference: `MANUAL:${reference}`,
    }, req.body.restock !== false);
    if (!finalized.changed) {
      return res.status(409).json({ message: 'Sipariş mutabakatı tamamlanamadı.' });
    }
    await pool.query(
      'INSERT INTO payment_logs (type, data) VALUES ($1,$2::jsonb)',
      ['refund_manual_reconciliation', JSON.stringify({
        orderId: order.id,
        orderNumber: order.order_number,
        reference,
        by: req.user.email,
      })]
    ).catch(() => {});
    res.json(mapOrder(finalized.order));
  } catch (err) {
    console.error('Manual refund reconciliation error:', err.message);
    await markRefundFailed(req.params.id, err.message, true).catch(() => {});
    res.status(500).json({ message: 'Manuel mutabakat tamamlanamadı.' });
  }
});

// PUT /api/orders/:id — sipariş durumu/not güncelle (kargo alanları /api/shipping üzerinden yönetilir)
router.put('/:id', async (req, res) => {
  try {
    const { fulfillmentStatus, note } = req.body;
    const allowedFulfillmentStatuses = new Set(['processing', 'shipped', 'delivered', 'cancelled']);
    if (fulfillmentStatus !== undefined && !allowedFulfillmentStatuses.has(fulfillmentStatus)) {
      return res.status(400).json({ message: 'Geçersiz sipariş durumu.' });
    }
    if (fulfillmentStatus === 'shipped' || fulfillmentStatus === 'delivered') {
      return res.status(400).json({
        message: 'Kargoya verildi ve teslim edildi durumları gerçek takip kaydı üzerinden güncellenmelidir.',
      });
    }
    if (fulfillmentStatus === 'cancelled') {
      const { rows: currentRows } = await pool.query('SELECT * FROM orders WHERE id=$1', [req.params.id]);
      const current = currentRows[0];
      if (!current) return res.status(404).json({ message: 'Sipariş bulunamadı.' });
      if (current.payment_status === 'paid') {
        return res.status(409).json({
          message: 'Ödenmiş sipariş doğrudan iptal edilemez. Önce iyzico iptal/iade işlemini tamamlayın.',
        });
      }
      if (current.payment_status === 'pending') {
        await releaseOrderReservation(current.id, 'failed');
      }
    }

    const sets = [];
    const vals = [];
    let idx = 1;

    if (fulfillmentStatus !== undefined) {
      sets.push(`fulfillment_status=$${idx++}`); vals.push(fulfillmentStatus);
      if (fulfillmentStatus === 'cancelled') { sets.push(`cancelled_at=NOW()`); }
    }
    if (note !== undefined) { sets.push(`note=$${idx++}`); vals.push(String(note || '').trim().slice(0, 1000)); }
    if (!sets.length) return res.status(400).json({ message: 'Güncellenecek alan yok.' });

    vals.push(req.params.id);
    const { rows } = await pool.query(`UPDATE orders SET ${sets.join(', ')} WHERE id=$${idx} RETURNING *`, vals);
    if (!rows.length) return res.status(404).json({ message: 'Sipariş bulunamadı.' });

    res.json(mapOrder(rows[0]));
  } catch (err) {
    console.error('Order PUT error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

module.exports = router;
