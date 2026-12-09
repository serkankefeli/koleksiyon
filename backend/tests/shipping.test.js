const test = require('node:test');
const assert = require('node:assert/strict');

const {
  getCarrier,
  normalizeCarriers,
  normalizeTrackingNumber,
  buildTrackingUrl,
  fulfillmentForShipmentStatus,
} = require('../services/shipping');

test('desteklenen taşıyıcı için güvenli takip bağlantısı oluşturulur', () => {
  const url = buildTrackingUrl('yurtici', 'YK/12345');
  assert.match(url, /^https:\/\/www\.yurticikargo\.com\//);
  assert.match(url, /YK%2F12345/);
  assert.equal(getCarrier('unknown'), null);
});

test('MNG kimliği DHL eCommerce olarak geriye dönük desteklenir', () => {
  assert.equal(getCarrier('mng').id, 'dhl-ecommerce');
  assert.equal(getCarrier('dhl-ecommerce').name, 'DHL eCommerce');
  assert.match(buildTrackingUrl('mng', '123456789012'), /^https:\/\/kargotakip\.dhlecommerce\.com\.tr\//);
});

test('özel kargo firmaları güvenli biçimde normalize edilir', () => {
  const carriers = normalizeCarriers([
    { id: 'ornek-kargo', name: 'Örnek Kargo', trackingUrlTemplate: 'https://example.com/takip/{code}', accountCode: 'ABC', active: true },
    { id: 'zararli', name: 'Zararlı', trackingUrlTemplate: 'javascript:alert(1)' },
  ]);
  assert.equal(carriers.length, 1);
  assert.equal(carriers[0].accountCode, 'ABC');
  assert.equal(buildTrackingUrl('ornek-kargo', 'ABC123', carriers), 'https://example.com/takip/ABC123');
});

test('geçersiz veya bağlantı enjekte edebilecek takip numarası reddedilir', () => {
  assert.equal(normalizeTrackingNumber(''), null);
  assert.equal(normalizeTrackingNumber('x y z'), null);
  assert.equal(normalizeTrackingNumber('123?<script>'), null);
  assert.equal(buildTrackingUrl('yurtici', 'https://evil.example'), null);
});

test('gönderi durumu sipariş teslimat durumuna güvenli biçimde yansır', () => {
  assert.equal(fulfillmentForShipmentStatus('label_created', 'processing'), 'processing');
  assert.equal(fulfillmentForShipmentStatus('in_transit', 'processing'), 'shipped');
  assert.equal(fulfillmentForShipmentStatus('out_for_delivery', 'processing'), 'shipped');
  assert.equal(fulfillmentForShipmentStatus('delivered', 'shipped'), 'delivered');
  assert.equal(fulfillmentForShipmentStatus('returned', 'shipped'), 'shipped');
});
