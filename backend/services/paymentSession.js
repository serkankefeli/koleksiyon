const pool = require('../db');

const PAYMENT_SESSION_MINUTES = 30;

async function savePaymentSession({ orderId, token, html }, db = pool) {
  if (!orderId || !token || !html) throw new Error('Ödeme oturumu bilgileri eksik.');

  const { rows } = await db.query(
    `UPDATE orders
     SET iyzico_token=$2,
         payment_form_html=$3,
         payment_form_expires_at=NOW() + ($4 * INTERVAL '1 minute')
     WHERE id=$1 AND payment_status='pending'
     RETURNING order_number, customer_email, total, payment_form_expires_at`,
    [orderId, token, html, PAYMENT_SESSION_MINUTES]
  );
  if (!rows.length) throw new Error('Bekleyen sipariş için ödeme oturumu kaydedilemedi.');
  return rows[0];
}

async function getPaymentSession(token, db = pool) {
  if (typeof token !== 'string' || token.length === 0 || token.length > 1024) return null;

  const { rows } = await db.query(
    `SELECT id AS order_id, order_number, customer_email, total,
            payment_form_html, payment_form_expires_at
     FROM orders
     WHERE iyzico_token=$1
       AND payment_status='pending'
       AND payment_form_html IS NOT NULL
       AND payment_form_expires_at > NOW()`,
    [token]
  );
  return rows[0] || null;
}

module.exports = {
  PAYMENT_SESSION_MINUTES,
  getPaymentSession,
  savePaymentSession,
};
