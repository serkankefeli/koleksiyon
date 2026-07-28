/**
 * koleksiyon.me — Nodemailer wrapper
 * SMTP ayarlarını app_config('settings') içinden okur, transport oluşturur.
 */
const nodemailer = require('nodemailer');
const pool = require('../db');
const escapeHtml = require('./escapeHtml');

async function getSmtpSettings() {
  try {
    const { rows } = await pool.query("SELECT value FROM app_config WHERE key='settings'");
    const s = rows[0]?.value || {};
    return {
      host: s.smtpHost || '',
      port: parseInt(s.smtpPort || '587', 10),
      secure: !!s.smtpSecure,
      user: s.smtpUser || '',
      pass: s.smtpPass || '',
      fromName: s.smtpFromName || 'koleksiyon.me',
      fromEmail: s.smtpFromEmail || s.smtpUser || '',
      enabled: s.smtpEnabled !== false && !!s.smtpHost,
    };
  } catch {
    return { enabled: false };
  }
}

async function createTransport() {
  const cfg = await getSmtpSettings();
  if (!cfg.enabled || !cfg.host) throw new Error('SMTP ayarları yapılmamış.');
  return {
    transport: nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.secure,
      auth: { user: cfg.user, pass: cfg.pass },
      tls: { rejectUnauthorized: false },
    }),
    from: `"${cfg.fromName}" <${cfg.fromEmail || cfg.user}>`,
  };
}

async function sendMail(to, subject, html) {
  const { transport, from } = await createTransport();
  await transport.sendMail({ from, to, subject, html });
}

async function sendOrderConfirmationEmail(order, items) {
  try {
    const rows = items.map(i => `<tr><td>${escapeHtml(i.product_name)} ${i.variant_label ? `(${escapeHtml(i.variant_label)})` : ''}</td><td>${Number(i.quantity)}</td><td>₺${Number(i.unit_price).toLocaleString('tr-TR')}</td><td>₺${Number(i.line_total).toLocaleString('tr-TR')}</td></tr>`).join('');
    const html = `
      <div style="font-family:sans-serif;max-width:520px;margin:0 auto">
        <h2>Siparişiniz alındı — ${escapeHtml(order.order_number)}</h2>
        <p>Merhaba ${escapeHtml(order.customer_name)}, ödemeniz onaylandı. Sipariş özeti:</p>
        <table style="width:100%;border-collapse:collapse" cellpadding="8">
          <thead><tr><th align="left">Ürün</th><th>Adet</th><th>Birim</th><th>Toplam</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
        <p style="text-align:right;font-weight:bold;font-size:18px">Genel Toplam: ₺${Number(order.total).toLocaleString('tr-TR')}</p>
        <p>Teslimat adresi: ${escapeHtml(order.shipping_address)}, ${escapeHtml(order.shipping_district)} / ${escapeHtml(order.shipping_city)}</p>
        <p>Sipariş numaranızla (<b>${escapeHtml(order.order_number)}</b>) ve e-posta adresinizle sipariş durumunu takip edebilirsiniz.</p>
      </div>`;
    await sendMail(order.customer_email, `Siparişiniz Alındı — ${order.order_number}`, html);
  } catch (err) {
    console.error('[mailer] Sipariş onay e-postası gönderilemedi:', err.message);
  }
}

async function sendOrderShippedEmail(order, items = []) {
  try {
    const carrierName = escapeHtml(order.carrier || 'Kargo');
    const trackingNo = escapeHtml(order.tracking_number || order.trackingNumber || 'Henüz Girilmedi');
    const customerName = escapeHtml(order.customer_name || order.customerName);
    const orderNumber = escapeHtml(order.order_number || order.orderNumber);
    const html = `
      <div style="font-family:sans-serif;max-width:520px;margin:0 auto;color:#333;line-height:1.6">
        <h2 style="color:#166534">🚚 Siparişiniz Kargoya Verildi!</h2>
        <p>Merhaba <b>${customerName}</b>,</p>
        <p><b>${orderNumber}</b> numaralı siparişiniz kargo firmasına teslim edilmiştir.</p>

        <div style="background:#f0fdf4;border:1px solid #bbf7d0;padding:16px;border-radius:8px;margin:20px 0">
          <div style="font-weight:bold;color:#166534">Kargo Firması: ${carrierName}</div>
          <div style="font-size:16px;margin-top:4px">Takip Numarası: <b>${trackingNo}</b></div>
        </div>

        <p>Sipariş detaylarınızı ve canlı kargo durumunu sitemiz üzerinden <a href="https://koleksiyon.me/siparis-sorgula">Sipariş Takip</a> sayfasından sorgulayabilirsiniz.</p>
        <p style="color:#666;font-size:13px;margin-top:24px">koleksiyon.me — Doğal Taş ve El Yapımı Tesbihler</p>
      </div>`;
    await sendMail(order.customer_email || order.customerEmail, `Siparişiniz Kargolandı — ${order.order_number || order.orderNumber}`, html);
  } catch (err) {
    console.error('[mailer] Kargo e-postası gönderilemedi:', err.message);
  }
}

module.exports = { sendMail, getSmtpSettings, createTransport, sendOrderConfirmationEmail, sendOrderShippedEmail };
