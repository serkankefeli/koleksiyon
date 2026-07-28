const test = require('node:test');
const assert = require('node:assert/strict');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-that-is-at-least-32-characters';

const { slugify } = require('../routes/blog');

test('Türkçe blog başlığı güvenli URL adresine dönüştürülür', () => {
  assert.equal(
    slugify('Kehribar Tesbih Bakımı: İpuçları ve Öneriler'),
    'kehribar-tesbih-bakimi-ipuclari-ve-oneriler'
  );
});

test('slug başındaki ve sonundaki ayraçlar temizlenir', () => {
  assert.equal(slugify('  --- Oltu Taşı ---  '), 'oltu-tasi');
});
