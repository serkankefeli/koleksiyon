const test = require('node:test');
const assert = require('node:assert/strict');

const { notifyStockAvailability } = require('../services/stockNotification');

function createDb(entries) {
  const marked = [];
  return {
    marked,
    async query(sql, params) {
      const normalized = String(sql).replace(/\s+/g, ' ').trim();
      if (normalized.startsWith('SELECT sn.id')) return { rows: entries };
      if (normalized.startsWith('UPDATE stock_notifications')) {
        marked.push(params[0]);
        return { rows: [] };
      }
      throw new Error(`Beklenmeyen sorgu: ${normalized}`);
    },
  };
}

test('stok e-postası başarıyla gönderilince kayıt notified yapılır', async () => {
  const db = createDb([{
    id: 1,
    email: 'buyer@example.com',
    product_name: 'Kehribar Tesbih',
    slug: 'kehribar-tesbih',
    stock: 3,
    attribute_values: { renk: 'Sarı' },
  }]);
  const sent = [];
  const mailer = async (to, subject, html) => sent.push({ to, subject, html });

  const result = await notifyStockAvailability('variant-1', db, mailer);

  assert.deepEqual(result, { found: 1, sent: 1 });
  assert.deepEqual(db.marked, [1]);
  assert.equal(sent[0].to, 'buyer@example.com');
  assert.match(sent[0].html, /Kehribar Tesbih/);
});

test('e-posta gönderilemezse kayıt beklemede kalır', async () => {
  const db = createDb([{
    id: 2,
    email: 'buyer@example.com',
    product_name: 'Oltu Tesbih',
    slug: 'oltu-tesbih',
    stock: 2,
    attribute_values: {},
  }]);
  const mailer = async () => { throw new Error('smtp unavailable'); };

  const result = await notifyStockAvailability('variant-2', db, mailer);

  assert.deepEqual(result, { found: 1, sent: 0 });
  assert.deepEqual(db.marked, []);
});
