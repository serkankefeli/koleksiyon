const test = require('node:test');
const assert = require('node:assert/strict');

const { calculateShippingFee, parseShippingExtraFee } = require('../services/shippingFee');
const { validateCartItems } = require('../utils/checkoutValidation');

test('ek kargo ücreti yoksa yalnızca genel kargo ücreti alınır', () => {
  const result = calculateShippingFee({
    subtotal: 500,
    settings: { shippingFee: 120, freeShippingThreshold: 2000 },
    items: [{ shippingExtraFee: 0, qty: 1 }],
  });
  assert.deepEqual(result, { baseFee: 120, extraFee: 0, shippingFee: 120, freeShippingApplied: false });
});

test('ürün ek kargo ücreti adet başına genel ücrete eklenir', () => {
  const result = calculateShippingFee({
    subtotal: 1500,
    settings: { shippingFee: 120, freeShippingThreshold: 5000 },
    items: [{ shippingExtraFee: 150, qty: 2 }, { shippingExtraFee: 0, qty: 3 }],
  });
  assert.equal(result.baseFee, 120);
  assert.equal(result.extraFee, 300);
  assert.equal(result.shippingFee, 420);
});

test('ücretsiz kargo sınırı genel ücreti kaldırır ama ek ücreti kaldırmaz', () => {
  const result = calculateShippingFee({
    subtotal: 6000,
    settings: { shippingFee: 120, freeShippingThreshold: 5000 },
    items: [{ shippingExtraFee: 250, qty: 1 }],
  });
  assert.deepEqual(result, { baseFee: 0, extraFee: 250, shippingFee: 250, freeShippingApplied: true });
});

test('ücretsiz kargo sınırı 0 veya boşsa ücretsiz kargo uygulanmaz', () => {
  for (const freeShippingThreshold of [0, '0', '', null, undefined]) {
    const result = calculateShippingFee({ subtotal: 100, settings: { shippingFee: 90, freeShippingThreshold }, items: [] });
    assert.equal(result.shippingFee, 90, `threshold=${freeShippingThreshold}`);
    assert.equal(result.freeShippingApplied, false);
  }
});

test('geçersiz veya negatif ücretler sıfır sayılır ve kuruş yuvarlanır', () => {
  const result = calculateShippingFee({
    subtotal: 100,
    settings: { shippingFee: 'abc' },
    items: [{ shippingExtraFee: -50, qty: 1 }, { shippingExtraFee: 33.333, qty: 3 }, { shippingExtraFee: 10, qty: 'x' }],
  });
  assert.equal(result.baseFee, 0);
  assert.equal(result.extraFee, 99.99);
  assert.equal(result.shippingFee, 99.99);
});

test('admin ek kargo ücreti girdisi doğrulanır', () => {
  assert.deepEqual(parseShippingExtraFee(undefined), { value: undefined });
  assert.deepEqual(parseShippingExtraFee(''), { value: 0 });
  assert.deepEqual(parseShippingExtraFee(null), { value: 0 });
  assert.deepEqual(parseShippingExtraFee('149.999'), { value: 150 });
  assert.ok(parseShippingExtraFee(-1).error);
  assert.ok(parseShippingExtraFee('abc').error);
  assert.ok(parseShippingExtraFee(100001).error);
});

test('kargo teklifi için sepet kalemleri birleştirilir ve doğrulanır', () => {
  assert.deepEqual(
    validateCartItems([{ variantId: 'a', qty: 1 }, { variantId: 'a', qty: 2 }, { variantId: 'b', qty: 1 }]).value,
    [{ variantId: 'a', qty: 3 }, { variantId: 'b', qty: 1 }]
  );
  assert.ok(validateCartItems([]).error);
  assert.ok(validateCartItems([{ variantId: 'a', qty: 0 }]).error);
  assert.ok(validateCartItems('x').error);
});
