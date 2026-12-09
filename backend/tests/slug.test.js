const test = require('node:test');
const assert = require('node:assert/strict');
const { slugify, uniqueSlug } = require('../utils/slug');

test('Türkçe adlar temiz URL adresine dönüşür', () => {
  assert.equal(slugify('Hobi Ürünleri'), 'hobi-urunleri');
  assert.equal(slugify('İstanbul Silueti — Fine Art Baskı'), 'istanbul-silueti-fine-art-baski');
  assert.equal(slugify('  Çiçekli Natürmort / Suluboya  '), 'cicekli-naturmort-suluboya');
  assert.equal(slugify('ĞÜŞİÖÇ ğüşıöç'), 'gusioc-gusioc');
  assert.equal(slugify('!!!'), '');
});

test('adres uzunluğu sınırlanır ve sonda tire kalmaz', () => {
  const slug = slugify('a'.repeat(79) + ' b', 80);
  assert.equal(slug, 'a'.repeat(79));
});

function fakeDb(existing) {
  return { query: async (sql, [slug]) => ({ rowCount: existing.includes(slug) ? 1 : 0 }) };
}

test('dolu adres için sıradaki boş numara kullanılır', async () => {
  assert.equal(await uniqueSlug(fakeDb([]), 'categories', 'Tablo', 'kategori'), 'tablo');
  assert.equal(await uniqueSlug(fakeDb(['tablo', 'tablo-2']), 'categories', 'Tablo', 'kategori'), 'tablo-3');
});

test('ad adres üretmiyorsa varsayılan kullanılır', async () => {
  assert.equal(await uniqueSlug(fakeDb([]), 'products', '???', 'urun'), 'urun');
});

test('yalnızca izinli tablolarda çalışır', async () => {
  await assert.rejects(() => uniqueSlug(fakeDb([]), 'users', 'x', 'x'));
});
