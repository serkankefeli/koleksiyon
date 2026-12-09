const test = require('node:test');
const assert = require('node:assert/strict');

const { hasPermission, permissionForRequest, normalizeRole } = require('../utils/adminPermissions');

test('sahip rolü tüm izinlere, diğer roller yalnızca tanımlı izinlere erişir', () => {
  assert.equal(hasPermission({ role: 'admin', adminRole: 'owner' }, 'admins.manage'), true);
  assert.equal(hasPermission({ role: 'admin', adminRole: 'support' }, 'orders.manage'), true);
  assert.equal(hasPermission({ role: 'admin', adminRole: 'support' }, 'content.manage'), false);
  assert.equal(hasPermission({ role: 'customer', adminRole: 'owner' }, 'admins.manage'), false);
});

test('geçersiz yönetici rolü güvenli varsayılan role normalize edilir', () => {
  assert.equal(normalizeRole('unknown'), 'admin');
});

test('admin endpointleri HTTP metoduna göre izin üretir', () => {
  assert.equal(permissionForRequest({ baseUrl: '/api/admin-users', path: '/', method: 'GET' }), 'admins.read');
  assert.equal(permissionForRequest({ baseUrl: '/api/admin-users', path: '/me', method: 'PUT' }), 'admins.self');
  assert.equal(permissionForRequest({ baseUrl: '/api/products', path: '/', method: 'GET' }), 'catalog.read');
  assert.equal(permissionForRequest({ baseUrl: '/api/products', path: '/', method: 'POST' }), 'catalog.manage');
});
