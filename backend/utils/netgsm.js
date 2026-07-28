/**
 * koleksiyon.me — Netgsm SMS Entegrasyon Servisi
 * http(s)://api.netgsm.com.tr üzerinden SMS gönderimi yapar.
 */
const pool = require('../db');

async function getNetgsmSettings() {
  try {
    const { rows } = await pool.query("SELECT value FROM app_config WHERE key='settings'");
    const s = rows[0]?.value || {};
    return {
      usercode: s.netgsmUsercode || '',
      password: s.netgsmPassword || '',
      header: s.netgsmHeader || 'KOLEKSIYON',
      enabled: !!s.netgsmEnabled && !!s.netgsmUsercode && !!s.netgsmPassword,
    };
  } catch (err) {
    return { enabled: false };
  }
}

function cleanPhone(phone) {
  if (!phone) return '';
  let digits = phone.replace(/\D/g, '');
  if (digits.startsWith('90') && digits.length === 12) digits = digits.slice(2);
  if (digits.startsWith('0') && digits.length === 11) digits = digits.slice(1);
  return digits;
}

/**
 * Netgsm REST API ile SMS gönderimi
 */
async function sendSms(phone, message) {
  const cfg = await getNetgsmSettings();
  if (!cfg.enabled) {
    console.log(`[Netgsm] SMS devre dışı veya ayarlar eksik. Mesaj gönderilmedi: "${message}" -> ${phone}`);
    return { success: false, reason: 'disabled' };
  }

  const gsm = cleanPhone(phone);
  if (!gsm || gsm.length !== 10) {
    console.warn(`[Netgsm] Geçersiz GSM numarası: ${phone}`);
    return { success: false, reason: 'invalid_phone' };
  }

  try {
    const params = new URLSearchParams({
      usercode: cfg.usercode,
      password: cfg.password,
      gsmno: gsm,
      message: message,
      msgheader: cfg.header,
      dil: 'TR',
    });

    const res = await fetch(`https://api.netgsm.com.tr/sms/send/get/?${params.toString()}`);
    const responseText = await res.text();

    // Netgsm Başarılı yanıtlar '00' veya mesaj ID ile başlar
    const isSuccess = responseText.startsWith('00') || /^\d+/.test(responseText.trim());
    console.log(`[Netgsm] SMS Gönderim sonucu (${gsm}): ${responseText.trim()}`);
    return { success: isSuccess, code: responseText.trim() };
  } catch (err) {
    console.error('[Netgsm] SMS gönderim hatası:', err.message);
    return { success: false, error: err.message };
  }
}

/**
 * Sipariş alındığında müşteriye giden SMS
 */
async function sendOrderPlacedSms(order) {
  const msg = `Sayin ${order.customer_name || 'Musterimiz'}, ${order.order_number || ''} nolu siparisiniz basariyla alinmistir. Detaylar: koleksiyon.me`;
  return sendSms(order.customer_phone, msg);
}

/**
 * Sipariş kargoya verildiğinde müşteriye giden SMS
 */
async function sendOrderShippedSms(order) {
  const carrierName = order.carrier || 'Kargo';
  const trackingNo = order.tracking_number || order.trackingNumber || '';
  const msg = `Sayin ${order.customer_name || 'Musterimiz'}, ${order.order_number || ''} nolu siparisiniz ${carrierName} ile kargolanmistir. Takip No: ${trackingNo}. koleksiyon.me`;
  return sendSms(order.customer_phone, msg);
}

module.exports = {
  getNetgsmSettings,
  sendSms,
  sendOrderPlacedSms,
  sendOrderShippedSms,
};
