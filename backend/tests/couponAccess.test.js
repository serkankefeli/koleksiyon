const test = require('node:test');
const assert = require('node:assert/strict');
const { canCustomerUseCoupon, hasCustomerReachedCouponLimit } = require('../services/couponAccess');

test('herkese açık kupon hesap olmadan kullanılabilir', async () => {
  const db = { query: async () => { throw new Error('Sorgu yapılmamalı'); } };
  assert.equal(await canCustomerUseCoupon(db, { id: 'coupon-1', scope: 'public' }, null), true);
});

test('müşteriye özel kupon misafir tarafından kullanılamaz', async () => {
  const db = { query: async () => { throw new Error('Sorgu yapılmamalı'); } };
  assert.equal(await canCustomerUseCoupon(db, { id: 'coupon-1', scope: 'assigned' }, null), false);
});

test('müşteriye özel kupon yalnızca atanan hesapta kullanılabilir', async () => {
  const assignedDb = { query: async () => ({ rowCount: 1 }) };
  const otherDb = { query: async () => ({ rowCount: 0 }) };
  const coupon = { id: 'coupon-1', scope: 'assigned' };

  assert.equal(await canCustomerUseCoupon(assignedDb, coupon, 'customer-1'), true);
  assert.equal(await canCustomerUseCoupon(otherDb, coupon, 'customer-2'), false);
});

test('kişi başı limit dolduğunda kupon reddedilir', async () => {
  const db = { query: async () => ({ rows: [{ count: 2 }] }) };
  const coupon = { id: 'coupon-1', per_customer_limit: 2 };
  assert.equal(await hasCustomerReachedCouponLimit(db, coupon, 'customer-1'), true);
});

test('kişi başı limitli kupon misafir kullanımını zorunlu girişe yönlendirir', async () => {
  const db = { query: async () => { throw new Error('Sorgu yapılmamalı'); } };
  const coupon = { id: 'coupon-1', per_customer_limit: 1 };
  assert.equal(await hasCustomerReachedCouponLimit(db, coupon, null), true);
});

test('kişi başı limitsiz kupon kullanım geçmişi sorgulamaz', async () => {
  const db = { query: async () => { throw new Error('Sorgu yapılmamalı'); } };
  assert.equal(await hasCustomerReachedCouponLimit(db, { id: 'coupon-1', per_customer_limit: null }, null), false);
});
