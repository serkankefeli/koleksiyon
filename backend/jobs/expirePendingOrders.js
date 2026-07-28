/**
 * Ödeme formu 30dk içinde tamamlanmayan siparişleri stoğa iade edip 'expired' yapar.
 * Kalıcı ödeme oturumunun süresiyle eşleşir.
 */
const pool = require('../db');
const { releaseOrderReservation } = require('../services/orderPayment');

async function expirePendingOrders() {
  try {
    const { rows } = await pool.query(
      `SELECT id FROM orders
       WHERE payment_status='pending'
         AND reservation_released_at IS NULL
         AND created_at < NOW() - INTERVAL '30 minutes'`
    );
    let expiredCount = 0;
    for (const order of rows) {
      const result = await releaseOrderReservation(order.id, 'expired');
      if (result.changed) expiredCount++;
    }
    if (expiredCount) console.log(`[expirePendingOrders] ${expiredCount} sipariş süresi doldu, stok ve kupon rezervasyonu iade edildi.`);
  } catch (err) {
    console.error('[expirePendingOrders] error:', err.message);
  }
}

setInterval(expirePendingOrders, 10 * 60 * 1000);

module.exports = { expirePendingOrders };
