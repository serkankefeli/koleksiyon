const test = require('node:test');
const assert = require('node:assert/strict');
const detectMediaFile = require('../utils/detectMediaFile');

test('ürün fotoğrafı ve videosu dosya imzasından tanınır', () => {
  assert.deepEqual(
    detectMediaFile(Buffer.from([0xff, 0xd8, 0xff, 0, 0, 0, 0, 0, 0, 0, 0, 0])),
    { extension: '.jpg', mediaType: 'image' }
  );
  assert.deepEqual(
    detectMediaFile(Buffer.from([0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70, 0, 0, 0, 0])),
    { extension: '.mp4', mediaType: 'video' }
  );
  assert.deepEqual(
    detectMediaFile(Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0, 0, 0, 0, 0, 0, 0, 0])),
    { extension: '.webm', mediaType: 'video' }
  );
});

test('uzantısı medya gibi görünen zararlı içerik reddedilir', () => {
  assert.equal(detectMediaFile(Buffer.from('<script>alert(1)</script>')), null);
});
