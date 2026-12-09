const test = require('node:test');
const assert = require('node:assert/strict');

const { normalizeAuditPath, deriveAuditTarget, shouldAudit, hashIp } = require('../middleware/audit');

test('audit yolu sorgu değerlerini ve api önekini kaydetmez', () => {
  assert.equal(normalizeAuditPath('/api/admin-customers/abc/status?email=secret@example.com'), 'admin-customers/abc/status');
});

test('audit hedef türü ve kimliği güvenli biçimde çıkarılır', () => {
  assert.deepEqual(deriveAuditTarget('/api/products/product-1/variants/variant-2'), {
    targetType: 'products',
    targetId: 'product-1',
  });
});

test('yalnızca admin yazma işlemleri audit kapsamındadır', () => {
  assert.equal(shouldAudit({ method: 'PUT', user: { role: 'admin' } }), true);
  assert.equal(shouldAudit({ method: 'GET', user: { role: 'admin' } }), false);
  assert.equal(shouldAudit({ method: 'DELETE', user: { role: 'customer' } }), false);
});

test('IP adresi düz metin yerine sabit uzunlukta hashlenir', () => {
  assert.equal(hashIp('127.0.0.1').length, 24);
  assert.notEqual(hashIp('127.0.0.1'), '127.0.0.1');
});
