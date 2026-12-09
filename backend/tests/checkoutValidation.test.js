const test = require('node:test');
const assert = require('node:assert/strict');

const { validateCheckoutPayload } = require('../utils/checkoutValidation');

function validPayload() {
  return {
    items: [{ variantId: 'variant-1', qty: 2 }],
    customer: { name: 'Ada Lovelace', email: 'ADA@example.com', phone: '05551234567' },
    shipping: { address: 'Uzun ve geçerli bir teslimat adresi', city: 'İstanbul', district: 'Kadıköy' },
    note: '',
    couponCode: '',
  };
}

test('geçerli checkout verisi normalize edilir', () => {
  const result = validateCheckoutPayload(validPayload());
  assert.equal(result.error, undefined);
  assert.equal(result.value.customer.email, 'ada@example.com');
  assert.equal(result.value.items[0].qty, 2);
});

test('negatif, kesirli ve aşırı miktarlar reddedilir', () => {
  for (const qty of [-1, 0, 1.5, 21, '2']) {
    const payload = validPayload();
    payload.items[0].qty = qty;
    assert.match(validateCheckoutPayload(payload).error, /miktarı geçersiz/);
  }
});

test('aynı varyantın tekrarlanan satırları birleştirilir', () => {
  const payload = validPayload();
  payload.items.push({ variantId: 'variant-1', qty: 3 });
  const result = validateCheckoutPayload(payload);
  assert.deepEqual(result.value.items, [{ variantId: 'variant-1', qty: 5 }]);
});

test('geçersiz müşteri ve adres verileri reddedilir', () => {
  const badEmail = validPayload();
  badEmail.customer.email = 'not-an-email';
  assert.match(validateCheckoutPayload(badEmail).error, /E-posta/);

  const shortAddress = validPayload();
  shortAddress.shipping.address = 'Kısa';
  assert.match(validateCheckoutPayload(shortAddress).error, /adres/);
});

test('teslimat bilgileri olmadan ödeme başlatılamaz', () => {
  const payload = validPayload();
  delete payload.shipping;
  assert.match(validateCheckoutPayload(payload).error, /adres/);

  const missingDistrict = validPayload();
  missingDistrict.shipping.district = '';
  assert.match(validateCheckoutPayload(missingDistrict).error, /Şehir veya ilçe/);
});
