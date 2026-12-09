const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeNavigationItems, safeNavigationUrl } = require('../services/navigation');

test('navbar yalnızca güvenli site içi ve HTTPS bağlantılarını kabul eder', () => {
  assert.equal(safeNavigationUrl('/urunler'), '/urunler');
  assert.equal(safeNavigationUrl('https://example.com/koleksiyon'), 'https://example.com/koleksiyon');
  assert.equal(safeNavigationUrl('javascript:alert(1)'), '');
  assert.equal(safeNavigationUrl('//evil.example'), '');
  assert.equal(safeNavigationUrl('/urunler\\evil'), '');
});

test('navbar öğeleri sınırlandırılır ve geçersiz kayıtlar temizlenir', () => {
  const result = normalizeNavigationItems([
    { label: '  Yeni   Ürünler ', url: '/urunler', active: true, newTab: true },
    { label: 'Zararlı', url: 'javascript:alert(1)' },
    { label: 'Dış kaynak', url: 'https://example.com', newTab: true },
  ], { useDefaults: false });

  assert.deepEqual(result, [
    { id: 'nav-1', label: 'Yeni Ürünler', url: '/urunler', active: true, newTab: false },
    { id: 'nav-3', label: 'Dış kaynak', url: 'https://example.com/', active: true, newTab: true },
  ]);
});
