const test = require('node:test');
const assert = require('node:assert/strict');

const sanitizeLegalHtml = require('../utils/sanitizeLegalHtml');

test('güvenli yasal metin etiketleri korunur ve öznitelikleri atılır', () => {
  assert.equal(
    sanitizeLegalHtml('<h2 class="title">Başlık</h2><p style="color:red">Metin <strong>kalın</strong></p>'),
    '<h2>Başlık</h2><p>Metin <strong>kalın</strong></p>'
  );
});

test('script, görsel ve olay çalıştırıcı etiketleri çalışamaz', () => {
  const result = sanitizeLegalHtml('<script>alert(1)</script><img src=x onerror=alert(2)><p onclick=alert(3)>Güvenli</p>');
  assert.doesNotMatch(result, /<script|<img|onclick=/);
  assert.match(result, /&lt;script&gt;/);
  assert.match(result, /<p>Güvenli<\/p>/);
});
