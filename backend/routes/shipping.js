const crypto = require('crypto');
const express = require('express');
const router = express.Router();
const pool = require('../db');
const { authenticate, requireAdmin } = require('../middleware/auth');
const { sendOrderShippedEmail } = require('../utils/mailer');
const { sendOrderShippedSms } = require('../utils/netgsm');
const {
  CARRIERS,
  SHIPMENT_STATUSES,
  normalizeCarriers,
  getCarrier,
  normalizeTrackingNumber,
  buildTrackingUrl,
  fulfillmentForShipmentStatus,
} = require('../services/shipping');

async function getConfiguredCarriers() {
  const { rows } = await pool.query("SELECT value FROM app_config WHERE key='settings'");
  const settings = rows[0]?.value || {};
  const defaultCarrier = settings.defaultCarrier === 'mng' ? 'dhl-ecommerce' : settings.defaultCarrier;
  return normalizeCarriers(settings.shippingCarriers).sort((a, b) => {
    if (a.id === defaultCarrier) return -1;
    if (b.id === defaultCarrier) return 1;
    return a.sortOrder - b.sortOrder;
  });
}

function safeEqual(actual, expected) {
  if (!actual || !expected) return false;
  const actualBuffer = Buffer.from(String(actual));
  const expectedBuffer = Buffer.from(String(expected));
  return actualBuffer.length === expectedBuffer.length &&
    crypto.timingSafeEqual(actualBuffer, expectedBuffer);
}

function mapShipment(order, events = []) {
  return {
    orderId: order.id,
    orderNumber: order.order_number,
    carrier: order.carrier,
    trackingNumber: order.tracking_number,
    trackingUrl: order.tracking_url,
    status: order.shipment_status || 'pending',
    syncedAt: order.shipment_synced_at,
    shippedAt: order.shipped_at,
    deliveredAt: order.delivered_at,
    events: events.map(event => ({
      id: event.id,
      status: event.status,
      description: event.description,
      location: event.location,
      source: event.source,
      occurredAt: event.occurred_at,
    })),
  };
}

async function saveShipment({
  orderId,
  carrierId,
  trackingNumber,
  status,
  description = '',
  location = '',
  source = 'manual',
  externalId = null,
  occurredAt = null,
}) {
  const carriers = await getConfiguredCarriers();
  const carrier = getCarrier(carrierId, carriers);
  const normalizedTracking = normalizeTrackingNumber(trackingNumber);
  if (!carrier) return { error: 'Desteklenmeyen kargo firması.' };
  if (!normalizedTracking) return { error: 'Geçerli bir gerçek kargo takip numarası girin.' };
  if (!SHIPMENT_STATUSES.has(status)) return { error: 'Geçersiz gönderi durumu.' };

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query('SELECT * FROM orders WHERE id=$1 FOR UPDATE', [orderId]);
    const order = rows[0];
    if (!order) {
      await client.query('ROLLBACK');
      return { notFound: true };
    }
    if (order.payment_status !== 'paid') {
      await client.query('ROLLBACK');
      return { conflict: 'Yalnızca ödemesi tamamlanmış siparişe kargo kaydı eklenebilir.' };
    }

    const priorStatus = order.shipment_status || 'pending';
    if (externalId) {
      const { rows: duplicateRows } = await client.query(
        'SELECT id FROM shipment_events WHERE order_id=$1 AND source=$2 AND external_id=$3',
        [orderId, source, externalId]
      );
      if (duplicateRows.length) {
        const { rows: events } = await client.query(
          'SELECT * FROM shipment_events WHERE order_id=$1 ORDER BY occurred_at DESC, id DESC',
          [orderId]
        );
        await client.query('COMMIT');
        return { shipment: mapShipment(order, events), order, shouldNotify: false, duplicate: true };
      }
    }
    if (['delivered', 'returned', 'cancelled'].includes(priorStatus) && status !== priorStatus) {
      await client.query('ROLLBACK');
      return { conflict: 'Tamamlanmış gönderi durumu geriye alınamaz.' };
    }
    const fulfillmentStatus = fulfillmentForShipmentStatus(status, order.fulfillment_status);
    const trackingUrl = buildTrackingUrl(carrier.id, normalizedTracking, carriers);
    const { rows: updatedRows } = await client.query(
      `UPDATE orders
          SET carrier=$2,
              tracking_number=$3,
              tracking_url=$4,
              shipment_status=$5,
              shipment_synced_at=NOW(),
              fulfillment_status=$6,
              shipped_at=CASE
                WHEN $5 IN ('in_transit','out_for_delivery','delivered') THEN COALESCE(shipped_at, NOW())
                ELSE shipped_at
              END,
              delivered_at=CASE WHEN $5='delivered' THEN COALESCE(delivered_at, NOW()) ELSE delivered_at END
        WHERE id=$1
        RETURNING *`,
      [orderId, carrier.id, normalizedTracking, trackingUrl, status, fulfillmentStatus]
    );
    await client.query(
      `INSERT INTO shipment_events
         (order_id, status, description, location, source, external_id, occurred_at)
       VALUES ($1,$2,$3,$4,$5,$6,COALESCE($7::timestamptz,NOW()))
       ON CONFLICT (order_id, source, external_id) DO NOTHING`,
      [
        orderId,
        status,
        String(description || '').trim().slice(0, 500),
        String(location || '').trim().slice(0, 160),
        source,
        externalId,
        occurredAt,
      ]
    );
    const { rows: events } = await client.query(
      'SELECT * FROM shipment_events WHERE order_id=$1 ORDER BY occurred_at DESC, id DESC',
      [orderId]
    );
    await client.query('COMMIT');
    return {
      shipment: mapShipment(updatedRows[0], events),
      order: updatedRows[0],
      shouldNotify: !['in_transit', 'out_for_delivery', 'delivered'].includes(priorStatus) &&
        ['in_transit', 'out_for_delivery', 'delivered'].includes(status),
    };
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

router.get('/carriers', async (req, res) => {
  try {
    const carriers = await getConfiguredCarriers();
    res.json(carriers.filter(carrier => carrier.active).map(({ accountCode, ...carrier }) => carrier));
  } catch (error) {
    console.error('Carriers GET error:', error.message);
    res.json(normalizeCarriers(CARRIERS).map(({ accountCode, ...carrier }) => carrier));
  }
});

// Taşıyıcı/entegratör callback'i. Sağlayıcıya özel payload bu ortak sözleşmeye adapte edilir.
router.post('/webhooks/:carrier', async (req, res) => {
  const expectedSecret = process.env.SHIPPING_WEBHOOK_SECRET;
  if (!expectedSecret || expectedSecret.length < 32) {
    return res.status(503).json({ message: 'Kargo webhook yapılandırması eksik.' });
  }
  if (!safeEqual(req.get('x-shipping-webhook-secret'), expectedSecret)) {
    return res.status(401).json({ message: 'Geçersiz webhook imzası.' });
  }
  if (!req.body.eventId) {
    return res.status(400).json({ message: 'Tekrarlı olayları önlemek için eventId zorunludur.' });
  }

  try {
    const { rows } = await pool.query(
      `SELECT * FROM orders
       WHERE order_number=$1 OR (carrier=$2 AND tracking_number=$3)
       ORDER BY created_at DESC LIMIT 1`,
      [req.body.orderNumber || '', req.params.carrier, req.body.trackingNumber || '']
    );
    if (!rows.length) return res.status(404).json({ message: 'Sipariş bulunamadı.' });
    const result = await saveShipment({
      orderId: rows[0].id,
      carrierId: req.params.carrier,
      trackingNumber: req.body.trackingNumber || rows[0].tracking_number,
      status: req.body.status,
      description: req.body.description,
      location: req.body.location,
      source: `webhook:${req.params.carrier}`,
      externalId: req.body.eventId ? String(req.body.eventId).slice(0, 160) : null,
      occurredAt: req.body.occurredAt || null,
    });
    if (result.error) return res.status(400).json({ message: result.error });
    if (result.conflict) return res.status(409).json({ message: result.conflict });
    if (result.shouldNotify) {
      sendOrderShippedEmail(result.order).catch(() => {});
      sendOrderShippedSms(result.order).catch(() => {});
    }
    res.json(result.shipment);
  } catch (error) {
    console.error('Shipping webhook error:', error.message);
    res.status(500).json({ message: 'Kargo olayı işlenemedi.' });
  }
});

router.use(authenticate, requireAdmin);

router.get('/orders/:orderId', async (req, res) => {
  try {
    const [{ rows }, { rows: events }] = await Promise.all([
      pool.query('SELECT * FROM orders WHERE id=$1', [req.params.orderId]),
      pool.query('SELECT * FROM shipment_events WHERE order_id=$1 ORDER BY occurred_at DESC, id DESC', [req.params.orderId]),
    ]);
    if (!rows.length) return res.status(404).json({ message: 'Sipariş bulunamadı.' });
    res.json(mapShipment(rows[0], events));
  } catch (error) {
    console.error('Shipment GET error:', error.message);
    res.status(500).json({ message: 'Kargo bilgisi yüklenemedi.' });
  }
});

router.put('/orders/:orderId', async (req, res) => {
  try {
    const result = await saveShipment({
      orderId: req.params.orderId,
      carrierId: req.body.carrier,
      trackingNumber: req.body.trackingNumber,
      status: req.body.status || 'in_transit',
      description: req.body.description || 'Kargo bilgisi admin panelinden güncellendi.',
      location: req.body.location,
    });
    if (result.error) return res.status(400).json({ message: result.error });
    if (result.notFound) return res.status(404).json({ message: 'Sipariş bulunamadı.' });
    if (result.conflict) return res.status(409).json({ message: result.conflict });

    if (result.shouldNotify) {
      sendOrderShippedEmail(result.order).catch(() => {});
      sendOrderShippedSms(result.order).catch(() => {});
    }
    res.json(result.shipment);
  } catch (error) {
    console.error('Shipment PUT error:', error.message);
    res.status(500).json({ message: 'Kargo bilgisi kaydedilemedi.' });
  }
});

module.exports = router;
