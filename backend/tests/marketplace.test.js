const test = require('node:test');
const assert = require('node:assert/strict');
process.env.JWT_SECRET ||= 'marketplace-test-secret-at-least-32-characters';
const { _test } = require('../routes/marketplace');

test('Pazar Yeri bağlantıları yalnızca güvenli site içi ve HTTPS adreslerini kabul eder', () => {
  assert.equal(_test.safeLink('/urunler'), '/urunler');
  assert.equal(_test.safeLink('https://example.com/kampanya'), 'https://example.com/kampanya');
  assert.equal(_test.safeLink('//evil.example'), '');
  assert.equal(_test.safeLink('javascript:alert(1)'), '');
  assert.equal(_test.safeLink('http://example.com'), '');
});

test('Pazar Yeri içerik sayıları ve metin uzunlukları sınırlandırılır', () => {
  const config = _test.normalize({
    slides: Array.from({ length: 14 }, (_, index) => ({ title: `Slider ${index}`, active: true })),
    announcements: Array.from({ length: 25 }, (_, index) => ({ title: `İlan ${index}`, content: 'x'.repeat(900) })),
    featuredProductIds: Array.from({ length: 30 }, (_, index) => `product-${index}`),
    slideInterval: 500,
  });
  assert.equal(config.slides.length, 10);
  assert.equal(config.announcements.length, 20);
  assert.equal(config.announcements[0].content.length, 600);
  assert.equal(config.featuredProductIds.length, 24);
  assert.equal(config.slideInterval, 2500);
});

test('zamanlanmış ilan yalnızca yayın aralığında görünür', () => {
  const now = Date.parse('2026-07-29T12:00:00.000Z');
  assert.equal(_test.isPublished({ active: true, startsAt: '2026-07-29T11:00:00.000Z', endsAt: '2026-07-29T13:00:00.000Z' }, now), true);
  assert.equal(_test.isPublished({ active: true, startsAt: '2026-07-29T13:00:00.000Z', endsAt: null }, now), false);
  assert.equal(_test.isPublished({ active: false, startsAt: null, endsAt: null }, now), false);
});
