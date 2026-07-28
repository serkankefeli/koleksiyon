const test = require('node:test');
const assert = require('node:assert/strict');

const escapeHtml = require('../utils/escapeHtml');
const {
  PAYMENT_SESSION_MINUTES,
  getPaymentSession,
  savePaymentSession,
} = require('../services/paymentSession');

test('ödeme oturumu token, form ve süre bilgisiyle kaydedilir', async () => {
  const calls = [];
  const db = {
    async query(sql, params) {
      calls.push({ sql: String(sql).replace(/\s+/g, ' ').trim(), params });
      return {
        rows: [{
          order_number: 'KLK-1001',
          customer_email: 'test@example.com',
          total: '250.00',
          payment_form_expires_at: new Date(),
        }],
      };
    },
  };

  const result = await savePaymentSession({
    orderId: 'order-1',
    token: 'token-1',
    html: '<div>iyzico</div>',
  }, db);

  assert.equal(result.order_number, 'KLK-1001');
  assert.deepEqual(calls[0].params, ['order-1', 'token-1', '<div>iyzico</div>', PAYMENT_SESSION_MINUTES]);
  assert.match(calls[0].sql, /payment_form_expires_at/);
  assert.match(calls[0].sql, /payment_status='pending'/);
});

test('ödeme oturumu restart sonrası token ile veritabanından yüklenir', async () => {
  const stored = {
    order_id: 'order-2',
    order_number: 'KLK-1002',
    customer_email: 'buyer@example.com',
    total: '99.90',
    payment_form_html: '<div>form</div>',
  };
  const db = {
    async query(sql, params) {
      assert.match(String(sql), /payment_form_expires_at > NOW\(\)/);
      assert.deepEqual(params, ['persistent-token']);
      return { rows: [stored] };
    },
  };

  assert.deepEqual(await getPaymentSession('persistent-token', db), stored);
});

test('aşırı uzun veya boş token veritabanına gönderilmez', async () => {
  let queryCount = 0;
  const db = { async query() { queryCount++; return { rows: [] }; } };

  assert.equal(await getPaymentSession('', db), null);
  assert.equal(await getPaymentSession('x'.repeat(1025), db), null);
  assert.equal(queryCount, 0);
});

test('ödeme sayfasındaki kullanıcı metinleri HTML için kaçışlanır', () => {
  assert.equal(
    escapeHtml(`<img src=x onerror="alert('x')">&`),
    '&lt;img src=x onerror=&quot;alert(&#39;x&#39;)&quot;&gt;&amp;'
  );
});
