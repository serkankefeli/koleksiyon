const test = require('node:test');
const assert = require('node:assert/strict');
const detectImageExtension = require('../utils/detectImageExtension');

test('JPEG, PNG ve WEBP dosya imzaları tanınır', () => {
  assert.equal(detectImageExtension(Buffer.from([0xff, 0xd8, 0xff, 0, 0, 0, 0, 0, 0, 0, 0, 0])), '.jpg');
  assert.equal(detectImageExtension(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])), '.png');
  assert.equal(detectImageExtension(Buffer.from('RIFF0000WEBP')), '.webp');
});

test('uzantısı veya MIME türü taklit edilen içerik reddedilir', () => {
  assert.equal(detectImageExtension(Buffer.from('<html>zararlı içerik</html>')), null);
  assert.equal(detectImageExtension(Buffer.from('<svg onload=\"alert(1)\"></svg>')), null);
});
