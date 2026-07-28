const test = require('node:test');
const assert = require('node:assert/strict');

const { refundPayment } = require('../services/iyzicoRefund');

function createClient(transactions, refundResults) {
  const requests = [];
  let refundIndex = 0;
  return {
    requests,
    payment: {
      retrieve(request, callback) {
        requests.push({ type: 'retrieve', request });
        callback(null, {
          status: 'success',
          currency: 'TRY',
          itemTransactions: transactions,
        });
      },
    },
    refund: {
      create(request, callback) {
        requests.push({ type: 'refund', request });
        const result = refundResults[refundIndex++];
        if (result instanceof Error) callback(result);
        else callback(null, result);
      },
    },
  };
}

test('çok kalemli ödeme her paymentTransactionId için ayrı iade edilir', async () => {
  const client = createClient([
    { paymentTransactionId: 'tx-1', paidPrice: 120 },
    { paymentTransactionId: 'tx-2', paidPrice: 80 },
  ], [
    { status: 'success', price: 120, refundHostReference: 'ref-1' },
    { status: 'success', price: 80, refundHostReference: 'ref-2' },
  ]);

  const result = await refundPayment({
    paymentId: 'payment-1',
    price: 200,
    currency: 'TRY',
    ip: '127.0.0.1',
  }, client);

  assert.equal(result.status, 'success');
  assert.equal(result.price, 200);
  assert.equal(result.refundHostReference, 'ref-1,ref-2');
  assert.deepEqual(
    client.requests.filter(call => call.type === 'refund').map(call => ({
      id: call.request.paymentTransactionId,
      price: call.request.price,
    })),
    [{ id: 'tx-1', price: '120' }, { id: 'tx-2', price: '80' }]
  );
});

test('ilk kalemden sonra açık hata gelirse sonuç kısmi olarak işaretlenir', async () => {
  const client = createClient([
    { paymentTransactionId: 'tx-1', paidPrice: 100 },
    { paymentTransactionId: 'tx-2', paidPrice: 100 },
  ], [
    { status: 'success', price: 100, refundHostReference: 'ref-1' },
    { status: 'failure', errorMessage: 'İkinci kalem reddedildi.' },
  ]);

  const result = await refundPayment({
    paymentId: 'payment-2',
    price: 200,
    currency: 'TRY',
    ip: '127.0.0.1',
  }, client);

  assert.equal(result.status, 'failure');
  assert.equal(result.partial, true);
  assert.equal(result.completed.length, 1);
});

test('kısmi iadeden sonra ağ hatası mükerrer işlem riskini taşır', async () => {
  const client = createClient([
    { paymentTransactionId: 'tx-1', paidPrice: 100 },
    { paymentTransactionId: 'tx-2', paidPrice: 100 },
  ], [
    { status: 'success', price: 100, refundHostReference: 'ref-1' },
    new Error('socket timeout'),
  ]);

  await assert.rejects(
    refundPayment({
      paymentId: 'payment-3',
      price: 200,
      currency: 'TRY',
      ip: '127.0.0.1',
    }, client),
    err => err.message === 'socket timeout' && err.partial === true && err.completed.length === 1
  );
});
