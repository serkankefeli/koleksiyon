const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const {
  storeMedia,
  deleteMedia,
  inspectStorageConfig,
  keyFromReference,
} = require('../services/mediaStorage');

function withMediaEnv(values, callback) {
  const keys = Object.keys(values);
  const previous = Object.fromEntries(keys.map(key => [key, process.env[key]]));
  Object.entries(values).forEach(([key, value]) => {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  });
  return Promise.resolve()
    .then(callback)
    .finally(() => {
      keys.forEach(key => {
        if (previous[key] === undefined) delete process.env[key];
        else process.env[key] = previous[key];
      });
    });
}

test('local medya depolama dosyayı yazar, URL üretir ve siler', async () => {
  const root = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'koleksiyon-media-'));
  await withMediaEnv({
    MEDIA_STORAGE_DRIVER: 'local',
    MEDIA_LOCAL_ROOT: root,
    MEDIA_BASE_URL: undefined,
  }, async () => {
    const stored = await storeMedia({
      buffer: Buffer.from('test-image'),
      category: 'blog',
      extension: '.webp',
      contentType: 'image/webp',
      filenamePrefix: 'kapak',
    });

    assert.match(stored.url, /^\/uploads\/blog\/kapak-[\w-]+\.webp$/);
    assert.equal(await fs.promises.readFile(path.join(root, stored.key), 'utf8'), 'test-image');
    assert.equal(await deleteMedia(stored.url), true);
    await assert.rejects(fs.promises.access(path.join(root, stored.key)));
  });
  await fs.promises.rm(root, { recursive: true, force: true });
});

test('R2 yapılandırması eksik alanları readiness hatası olarak bildirir', () => {
  const result = inspectStorageConfig({
    NODE_ENV: 'production',
    MEDIA_STORAGE_DRIVER: 'r2',
    MEDIA_BASE_URL: 'http://media.example.com',
  });
  assert.equal(result.ok, false);
  assert.ok(result.errors.some(item => item.includes('MEDIA_S3_ENDPOINT')));
  assert.ok(result.errors.some(item => item.includes('HTTPS')));
});

test('yalnızca yönetilen medya adreslerinden güvenli object key çıkarılır', () => {
  const env = {
    MEDIA_STORAGE_DRIVER: 'r2',
    MEDIA_BASE_URL: 'https://media.koleksiyon.me',
  };
  assert.equal(
    keyFromReference('https://media.koleksiyon.me/products/example.webp', env),
    'products/example.webp'
  );
  assert.equal(keyFromReference('https://example.com/products/example.webp', env), null);
  assert.equal(keyFromReference('/uploads/../../secret.webp', env), null);
});
