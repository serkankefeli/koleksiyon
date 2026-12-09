const test = require('node:test');
const assert = require('node:assert/strict');
const sanitizeSvgLogo = require('../utils/sanitizeSvgLogo');

test('güvenli SVG logo kabul edilir ve XML açıklaması temizlenir', () => {
  const input = Buffer.from('<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path fill="#123456" d="M0 0h10v10z"/></svg>');
  const result = sanitizeSvgLogo(input);
  assert.ok(Buffer.isBuffer(result));
  assert.match(result.toString('utf8'), /^<svg/);
});

test('çalıştırılabilir veya dış kaynağa bağlanan SVG reddedilir', () => {
  assert.equal(sanitizeSvgLogo(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>')), null);
  assert.equal(sanitizeSvgLogo(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><path d="M0 0"/></svg>')), null);
  assert.equal(sanitizeSvgLogo(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><use href="https://example.com/a.svg#x"/></svg>')), null);
});
