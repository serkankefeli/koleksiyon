const test = require('node:test');
const assert = require('node:assert/strict');

const { sanitizeErrorMessage } = require('../utils/operational');
const { inspectRuntimeConfig } = require('../services/readiness');

test('hata mesajlarındaki bağlantı ve kimlik bilgileri maskelenir', () => {
  const message = sanitizeErrorMessage(
    'connect postgresql://user:pass@db/private password=secret token=abc Bearer ey.secret.value'
  );
  assert.doesNotMatch(message, /user:pass|password=secret|token=abc|ey\.secret/);
  assert.match(message, /\[REDACTED\]|\[DATABASE_URL\]/);
});

test('production readiness HTTPS ve ödeme anahtarlarını zorunlu tutar', () => {
  const result = inspectRuntimeConfig({ NODE_ENV: 'production', SITE_URL: 'http://example.com' });
  assert.equal(result.checks.siteUrl.ok, false);
  assert.equal(result.checks.payment.ok, false);
});

test('development ortamında harici servisler readiness engeli oluşturmaz', () => {
  const result = inspectRuntimeConfig({ NODE_ENV: 'development', SITE_URL: 'http://localhost:5173' });
  assert.equal(result.checks.siteUrl.ok, true);
  assert.equal(result.checks.payment.ok, true);
  assert.ok(result.warnings.length > 0);
});
