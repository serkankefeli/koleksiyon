const pool = require('../db');

const REFUND_OPERATIONS = new Set(['cancel', 'refund']);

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

async function claimRefund(orderId, operation, db = pool) {
  if (!REFUND_OPERATIONS.has(operation)) {
    return { claimed: false, reason: 'invalid_operation', order: null };
  }

  return withTransaction(db, async client => {
    const { rows } = await client.query('SELECT * FROM orders WHERE id=$1 FOR UPDATE', [orderId]);
    const order = rows[0];
    if (!order) return { claimed: false, reason: 'not_found', order: null };
    if (order.payment_status === 'refunded' || order.refund_status === 'completed') {
      return { claimed: false, reason: 'already_refunded', order };
    }
    if (order.refund_status === 'processing' || order.refund_status === 'manual_review') {
      return { claimed: false, reason: order.refund_status, order };
    }
    if (order.payment_status !== 'paid' || !order.iyzico_payment_id) {
      return { claimed: false, reason: 'not_paid', order };
    }

    const { rows: updatedRows } = await client.query(
      `UPDATE orders
       SET refund_status='processing', refund_type=$2, refund_error=NULL
       WHERE id=$1
       RETURNING *`,
      [orderId, operation]
    );
    return { claimed: true, reason: null, order: updatedRows[0] };
  });
}

async function markRefundFailed(orderId, message, requiresManualReview, db = pool) {
  const status = requiresManualReview ? 'manual_review' : 'failed';
  const { rows } = await db.query(
    `UPDATE orders
     SET refund_status=$2, refund_error=$3
     WHERE id=$1 AND refund_status='processing'
     RETURNING *`,
    [orderId, status, String(message || 'İyzico işlemi başarısız oldu.').slice(0, 1000)]
  );
  return rows[0] || null;
}

async function claimManualReconciliation(orderId, db = pool) {
  const { rows } = await db.query(
    `UPDATE orders
     SET refund_status='processing', refund_error=NULL
     WHERE id=$1 AND refund_status='manual_review' AND payment_status='paid'
     RETURNING *`,
    [orderId]
  );
  return rows[0] || null;
}

async function finalizeRefund(orderId, result, restock, db = pool) {
  return withTransaction(db, async client => {
    const { rows } = await client.query('SELECT * FROM orders WHERE id=$1 FOR UPDATE', [orderId]);
    const order = rows[0];
    if (!order) return { changed: false, reason: 'not_found', order: null };
    if (order.payment_status === 'refunded' || order.refund_status === 'completed') {
      return { changed: false, reason: 'already_refunded', order };
    }
    if (order.refund_status !== 'processing') {
      return { changed: false, reason: 'not_processing', order };
    }

    let inventoryRestockedAt = order.inventory_restocked_at;
    if (restock && !inventoryRestockedAt) {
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
      inventoryRestockedAt = new Date();
    }

    const reference = result.cancelHostReference || result.refundHostReference || result.hostReference || null;
    const amount = Number(result.price ?? order.total);
    const { rows: updatedRows } = await client.query(
      `UPDATE orders
       SET payment_status='refunded',
           fulfillment_status='cancelled',
           refund_status='completed',
           refund_amount=$2,
           refund_reference=$3,
           refund_error=NULL,
           refunded_at=NOW(),
           cancelled_at=COALESCE(cancelled_at, NOW()),
           inventory_restocked_at=$4
       WHERE id=$1
       RETURNING *`,
      [orderId, amount, reference, inventoryRestockedAt]
    );
    return { changed: true, reason: null, order: updatedRows[0] };
  });
}

module.exports = {
  claimManualReconciliation,
  claimRefund,
  finalizeRefund,
  markRefundFailed,
};
