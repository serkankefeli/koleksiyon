const test = require('node:test');
const assert = require('node:assert/strict');
const { _test } = require('../routes/seo');

test('sitemap değerleri XML enjeksiyonuna karşı kaçışlanır', () => {
  assert.equal(
    _test.xml('https://example.com/?q=a&x=<tag>"'),
    'https://example.com/?q=a&amp;x=&lt;tag&gt;&quot;'
  );
});

test('GEO metni HTML ve Markdown işaretlerinden arındırılır', () => {
  assert.equal(
    _test.plain('<p>**Kehribar**\nürün</p>', 100),
    'Kehribar ürün'
  );
});

test('göreli medya adresi canonical site adresine dönüştürülür', () => {
  assert.equal(
    _test.absolute('/uploads/products/example.webp', 'https://koleksiyon.me'),
    'https://koleksiyon.me/uploads/products/example.webp'
  );
});
