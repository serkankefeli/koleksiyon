// Kargo ücreti hesabı.
//
// Kurallar:
// - Genel kargo ücreti (settings.shippingFee) sipariş başına bir kez alınır.
// - Ara toplam ücretsiz kargo eşiğine (settings.freeShippingThreshold) ulaşırsa
//   genel kargo ücreti alınmaz.
// - Ürüne tanımlı ek kargo ücreti (products.shipping_extra_fee) adet başına
//   eklenir ve ücretsiz kargo eşiğinden etkilenmez. Büyük boy tablolar gibi
//   desi'si yüksek ürünlerin gerçek kargo maliyetini karşılamak içindir.

const MAX_SHIPPING_EXTRA_FEE = 100000;

function money(value) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? Math.round(number * 100) / 100 : 0;
}

function calculateShippingFee({ subtotal, settings = {}, items = [] }) {
  const threshold = settings.freeShippingThreshold;
  const hasThreshold = threshold != null && threshold !== '' && Number(threshold) > 0;
  const freeShippingApplied = hasThreshold && Number(subtotal) >= Number(threshold);
  const baseFee = freeShippingApplied ? 0 : money(settings.shippingFee);

  let extraFee = 0;
  for (const item of items) {
    const qty = Number.isInteger(Number(item.qty)) && Number(item.qty) > 0 ? Number(item.qty) : 0;
    extraFee += money(item.shippingExtraFee) * qty;
  }
  extraFee = Math.round(extraFee * 100) / 100;

  return {
    baseFee,
    extraFee,
    shippingFee: Math.round((baseFee + extraFee) * 100) / 100,
    freeShippingApplied,
  };
}

async function getShippingSettings(db) {
  try {
    const { rows } = await db.query("SELECT value FROM app_config WHERE key='settings'");
    const settings = rows[0]?.value || {};
    return { shippingFee: settings.shippingFee, freeShippingThreshold: settings.freeShippingThreshold };
  } catch {
    return {};
  }
}

// Admin formundan gelen değeri doğrular. undefined → alan gönderilmedi.
function parseShippingExtraFee(value) {
  if (value === undefined) return { value: undefined };
  if (value === null || value === '') return { value: 0 };
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0 || number > MAX_SHIPPING_EXTRA_FEE) {
    return { error: 'Ek kargo ücreti 0 ile 100.000 TL arasında olmalıdır.' };
  }
  return { value: Math.round(number * 100) / 100 };
}

module.exports = { calculateShippingFee, getShippingSettings, parseShippingExtraFee };
