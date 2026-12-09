const test = require('node:test');
const assert = require('node:assert/strict');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-that-is-at-least-32-characters';

const {
  completeOrderPayment,
  releaseOrderReservation,
} = require('../services/orderPayment');

function createFakeDb(initialOrder, options = {}) {
  let order = { ...initialOrder };
  const calls = [];
  let stockUpdates = 0;
  let couponUpdates = 0;
  let couponUsageDeletes = 0;

  const client = {
    async query(sql, params = []) {
      const normalized = String(sql).replace(/\s+/g, ' ').trim();
      calls.push({ sql: normalized, params });

      if (normalized === 'BEGIN' || normalized === 'COMMIT' || normalized === 'ROLLBACK') return { rows: [] };
      if (normalized.startsWith('SELECT * FROM orders')) return { rows: order ? [{ ...order }] : [] };

      if (normalized.startsWith('UPDATE product_variants')) {
        if (options.failStockUpdate) throw new Error('stock update failed');
        stockUpdates++;
        return { rows: [] };
      }
      if (normalized.startsWith('UPDATE coupons')) {
        couponUpdates++;
        return { rows: [] };
      }
      if (normalized.startsWith('DELETE FROM coupon_usages')) {
        couponUsageDeletes++;
        return { rows: [] };
      }
      if (normalized.includes('SET payment_status=$2')) {
        order = { ...order, payment_status: params[1], reservation_released_at: new Date().toISOString() };
        return { rows: [{ ...order }] };
      }
      if (normalized.includes("SET payment_status='paid'")) {
        order = { ...order, payment_status: 'paid', paid_at: new Date().toISOString(), iyzico_payment_id: params[1] };
        return { rows: [{ ...order }] };
      }
      throw new Error(`Beklenmeyen sorgu: ${normalized}`);
    },
    release() {
      calls.push({ sql: 'RELEASE', params: [] });
    },
  };

  return {
    db: { async connect() { return client; } },
    state: () => ({ order: { ...order }, calls, stockUpdates, couponUpdates, couponUsageDeletes }),
  };
}

test('rezervasyon aynı sipariş için yalnızca bir kez bırakılır', async () => {
  const fake = createFakeDb({
    id: 'order-1',
    payment_status: 'pending',
    reservation_released_at: null,
    coupon_code: 'YAZ10',
  });

  const first = await releaseOrderReservation('order-1', 'failed', fake.db);
  const second = await releaseOrderReservation('order-1', 'failed', fake.db);
  const state = fake.state();

  assert.equal(first.changed, true);
  assert.equal(second.changed, false);
  assert.equal(second.reason, 'already_finalized');
  assert.equal(state.stockUpdates, 1);
  assert.equal(state.couponUpdates, 1);
  assert.equal(state.couponUsageDeletes, 1);
  assert.equal(state.order.payment_status, 'failed');
  const finalizeSql = state.calls.find(call => call.sql.includes('SET payment_status=$2')).sql;
  assert.match(finalizeSql, /payment_form_html=NULL/);
  assert.match(finalizeSql, /payment_form_expires_at=NULL/);
});

test('başarılı ödeme yalnızca pending siparişi bir kez paid yapar', async () => {
  const fake = createFakeDb({
    id: 'order-2',
    payment_status: 'pending',
    reservation_released_at: null,
    coupon_code: null,
  });

  const first = await completeOrderPayment('order-2', 'payment-123', fake.db);
  const second = await completeOrderPayment('order-2', 'payment-123', fake.db);

  assert.equal(first.changed, true);
  assert.equal(second.changed, false);
  assert.equal(second.reason, 'already_paid');
  assert.equal(fake.state().order.iyzico_payment_id, 'payment-123');
  const finalizeSql = fake.state().calls.find(call => call.sql.includes("SET payment_status='paid'")).sql;
  assert.match(finalizeSql, /payment_form_html=NULL/);
  assert.match(finalizeSql, /payment_form_expires_at=NULL/);
});

test('rezervasyonu bırakılmış sipariş otomatik olarak paid yapılamaz', async () => {
  const fake = createFakeDb({
    id: 'order-3',
    payment_status: 'expired',
    reservation_released_at: new Date().toISOString(),
    coupon_code: null,
  });

  const result = await completeOrderPayment('order-3', 'late-payment', fake.db);

  assert.equal(result.changed, false);
  assert.equal(result.reason, 'reservation_released');
  assert.equal(fake.state().order.payment_status, 'expired');
});

test('stok iadesi başarısız olursa transaction rollback edilir', async () => {
  const fake = createFakeDb({
    id: 'order-4',
    payment_status: 'pending',
    reservation_released_at: null,
    coupon_code: null,
  }, { failStockUpdate: true });

  await assert.rejects(
    releaseOrderReservation('order-4', 'expired', fake.db),
    /stock update failed/
  );

  const callNames = fake.state().calls.map(call => call.sql);
  assert.ok(callNames.includes('ROLLBACK'));
  assert.ok(callNames.includes('RELEASE'));
  assert.equal(fake.state().order.payment_status, 'pending');
});
