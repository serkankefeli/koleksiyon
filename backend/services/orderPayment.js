const pool = require('../db');

const RELEASABLE_STATUSES = new Set(['failed', 'expired']);

async function withTransaction(db, work) {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Bekleyen siparişin stok ve kupon rezervasyonunu yalnızca bir kez serbest bırakır.
 * Sipariş satırı FOR UPDATE ile kilitlendiği için callback ve süre aşımı işi yarışamaz.
 */
async function releaseOrderReservation(orderId, targetStatus, db = pool) {
  if (!RELEASABLE_STATUSES.has(targetStatus)) {
    throw new Error(`Geçersiz rezervasyon bırakma durumu: ${targetStatus}`);
  }

  return withTransaction(db, async client => {
    const { rows } = await client.query(
      'SELECT * FROM orders WHERE id=$1 FOR UPDATE',
      [orderId]
    );
    const order = rows[0];
    if (!order) return { changed: false, reason: 'not_found', order: null };
    if (order.payment_status !== 'pending' || order.reservation_released_at) {
      return { changed: false, reason: 'already_finalized', order };
    }

    await client.query(
      `UPDATE product_variants pv
       SET stock = pv.stock + restored.quantity
       FROM (
         SELECT variant_id, SUM(quantity)::int AS quantity
         FROM order_items
         WHERE order_id=$1 AND variant_id IS NOT NULL
         GROUP BY variant_id
       ) restored
       WHERE pv.id=restored.variant_id`,
      [orderId]
    );

    if (order.coupon_code) {
      await client.query(
        `UPDATE coupons
         SET used_count=GREATEST(used_count - 1, 0)
         WHERE code=$1`,
        [order.coupon_code]
      );
      await client.query('DELETE FROM coupon_usages WHERE order_id=$1', [orderId]);
    }

    const { rows: updatedRows } = await client.query(
      `UPDATE orders
       SET payment_status=$2,
           reservation_released_at=NOW(),
           payment_form_html=NULL,
           payment_form_expires_at=NULL
       WHERE id=$1
       RETURNING *`,
      [orderId, targetStatus]
    );
    return { changed: true, reason: null, order: updatedRows[0] };
  });
}

/**
 * Ödemeyi yalnızca pending -> paid geçişinde tamamlar.
 * Dönüş değeri, bildirimlerin sadece ilk başarılı geçişte gönderilmesini sağlar.
 */
async function completeOrderPayment(orderId, paymentId, db = pool) {
  return withTransaction(db, async client => {
    const { rows } = await client.query(
      'SELECT * FROM orders WHERE id=$1 FOR UPDATE',
      [orderId]
    );
    const order = rows[0];
    if (!order) return { changed: false, reason: 'not_found', order: null };
    if (order.payment_status === 'paid') {
      return { changed: false, reason: 'already_paid', order };
    }
    if (order.payment_status !== 'pending' || order.reservation_released_at) {
      return { changed: false, reason: 'reservation_released', order };
    }

    const { rows: updatedRows } = await client.query(
      `UPDATE orders
       SET payment_status='paid',
           paid_at=NOW(),
           iyzico_payment_id=$2,
           payment_form_html=NULL,
           payment_form_expires_at=NULL
       WHERE id=$1
       RETURNING *`,
      [orderId, paymentId]
    );
    return { changed: true, reason: null, order: updatedRows[0] };
  });
}

module.exports = {
  completeOrderPayment,
  releaseOrderReservation,
};
