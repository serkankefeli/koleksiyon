const pool = require('../db');
const { sendMail } = require('../utils/mailer');
const escapeHtml = require('../utils/escapeHtml');

async function notifyStockAvailability(variantId, db = pool, mailer = sendMail) {
  const { rows } = await db.query(
    `SELECT sn.id, sn.email, p.name AS product_name, p.slug,
            pv.stock, pv.attribute_values
     FROM stock_notifications sn
     JOIN product_variants pv ON pv.id=sn.variant_id
     JOIN products p ON p.id=pv.product_id
     WHERE sn.variant_id=$1 AND sn.notified=false
       AND pv.stock > 0 AND pv.active=true AND p.active=true`,
    [variantId]
  );

  let sent = 0;
  for (const entry of rows) {
    const label = Object.values(entry.attribute_values || {}).filter(Boolean).join(' / ');
    const productUrl = `${process.env.SITE_URL || 'https://koleksiyon.me'}/urun/${encodeURIComponent(entry.slug)}`;
    try {
      await mailer(
        entry.email,
        `${entry.product_name} yeniden stokta`,
        `<div style="font-family:sans-serif;max-width:520px;margin:0 auto">
          <h2>${escapeHtml(entry.product_name)} yeniden stokta!</h2>
          ${label ? `<p>Varyant: ${escapeHtml(label)}</p>` : ''}
          <p>Beklediğiniz ürün yeniden satışa açıldı. Stok tükenmeden inceleyebilirsiniz.</p>
          <p><a href="${productUrl}">Ürünü görüntüle</a></p>
        </div>`
      );
      await db.query('UPDATE stock_notifications SET notified=true WHERE id=$1', [entry.id]);
      sent++;
    } catch (err) {
      console.error(`[stockNotification] ${entry.email} gönderilemedi:`, err.message);
    }
  }
  return { found: rows.length, sent };
}

module.exports = { notifyStockAvailability };
