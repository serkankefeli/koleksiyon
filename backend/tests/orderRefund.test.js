const test = require('node:test');
const assert = require('node:assert/strict');

const {
  claimRefund,
  finalizeRefund,
  markRefundFailed,
} = require('../services/orderRefund');

function createFakeDb(initialOrder, itemCount = 1) {
  let order = { ...initialOrder };
  const calls = [];
  let stockUpdates = 0;

  const client = {
    async query(sql, params = []) {
      const normalized = String(sql).replace(/\s+/g, ' ').trim();
      calls.push({ sql: normalized, params });
      if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(normalized)) return { rows: [] };
      if (normalized.startsWith('SELECT * FROM orders')) return { rows: order ? [{ ...order }] : [] };
      if (normalized.startsWith('SELECT COUNT(*)')) return { rows: [{ item_count: itemCount }] };
      if (normalized.includes("SET refund_status='processing'")) {
        order = { ...order, refund_status: 'processing', refund_type: params[1], refund_error: null };
        return { rows: [{ ...order }] };
      }
      if (normalized.startsWith('UPDATE product_variants')) {
        stockUpdates++;
        return { rows: [] };
      }
      if (normalized.includes("SET payment_status='refunded'")) {
        order = {
          ...order,
          payment_status: 'refunded',
          fulfillment_status: 'cancelled',
          refund_status: 'completed',
          refund_amount: params[1],
          refund_reference: params[2],
          inventory_restocked_at: params[3],
        };
        return { rows: [{ ...order }] };
      }
      if (normalized.includes('SET refund_status=$2')) {
        order = { ...order, refund_status: params[1], refund_error: params[2] };
        return { rows: [{ ...order }] };
      }
      throw new Error(`Beklenmeyen sorgu: ${normalized}`);
    },
    release() {
      calls.push({ sql: 'RELEASE', params: [] });
    },
  };

  return {
    db: {
      async connect() { return client; },
      query: client.query.bind(client),
    },
    state: () => ({ order: { ...order }, calls, stockUpdates }),
  };
}

function paidOrder(overrides = {}) {
  return {
    id: 'order-1',
    payment_status: 'paid',
    fulfillment_status: 'processing',
    refund_status: 'none',
    iyzico_payment_id: 'payment-1',
    total: '500.00',
    currency: 'TRY',
    inventory_restocked_at: null,
    ...overrides,
  };
}

test('tek kalemli ödenmiş sipariş iade işlemi için kilitlenir', async () => {
  const fake = createFakeDb(paidOrder(), 1);
  const result = await claimRefund('order-1', 'refund', fake.db);

  assert.equal(result.claimed, true);
  assert.equal(result.order.refund_status, 'processing');
  assert.equal(result.order.refund_type, 'refund');
});

test('çok kalemli sipariş kalem bazlı iade için kilitlenebilir', async () => {
  const fake = createFakeDb(paidOrder(), 2);
  const result = await claimRefund('order-1', 'refund', fake.db);

  assert.equal(result.claimed, true);
  assert.equal(result.reason, null);
  assert.equal(fake.state().order.refund_status, 'processing');
});

test('başarılı iade siparişi ve stoğu yalnızca bir kez günceller', async () => {
  const fake = createFakeDb(paidOrder({ refund_status: 'processing' }));
  const gatewayResult = {
    status: 'success',
    price: 500,
    refundHostReference: 'refund-ref-1',
  };

  const first = await finalizeRefund('order-1', gatewayResult, true, fake.db);
  const second = await finalizeRefund('order-1', gatewayResult, true, fake.db);

  assert.equal(first.changed, true);
  assert.equal(second.changed, false);
  assert.equal(second.reason, 'already_refunded');
  assert.equal(fake.state().stockUpdates, 1);
  assert.equal(fake.state().order.payment_status, 'refunded');
  assert.equal(fake.state().order.refund_reference, 'refund-ref-1');
});

test('belirsiz ağ sonucu manuel incelemeye kilitlenir', async () => {
  const fake = createFakeDb(paidOrder({ refund_status: 'processing' }));
  const updated = await markRefundFailed('order-1', 'socket timeout', true, fake.db);

  assert.equal(updated.refund_status, 'manual_review');
  assert.equal(updated.refund_error, 'socket timeout');
});
