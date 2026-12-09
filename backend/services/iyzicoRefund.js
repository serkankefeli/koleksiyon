const { randomUUID } = require('crypto');
const pool = require('../db');

async function getConfig() {
  let settings = {};
  try {
    const { rows } = await pool.query("SELECT value FROM app_config WHERE key='settings'");
    settings = rows[0]?.value || {};
  } catch {}

  const apiKey = process.env.IYZICO_API_KEY || settings.iyzicoApiKey || '';
  const secretKey = process.env.IYZICO_SECRET_KEY || settings.iyzicoSecretKey || '';
  const mode = process.env.IYZICO_MODE || settings.iyzicoMode || 'sandbox';
  const baseUrl = process.env.IYZICO_BASE_URL
    || (mode === 'production' ? 'https://api.iyzipay.com' : 'https://sandbox-api.iyzipay.com');
  return { apiKey, secretKey, baseUrl };
}

async function createClient() {
  const { apiKey, secretKey, baseUrl } = await getConfig();
  if (!apiKey || !secretKey) throw Object.assign(new Error('İyzico API anahtarları eksik.'), { configuration: true });
  const Iyzipay = require('iyzipay');
  return new Iyzipay({ apiKey, secretKey, uri: baseUrl });
}

function callIyzipay(resource, request) {
  return new Promise((resolve, reject) => {
    resource.create(request, (err, result) => {
      if (err) return reject(err);
      resolve(result);
    });
  });
}

function retrieveIyzipay(resource, request) {
  return new Promise((resolve, reject) => {
    resource.retrieve(request, (err, result) => {
      if (err) return reject(err);
      resolve(result);
    });
  });
}

async function cancelPayment({ paymentId, ip, reason, description }, client = null) {
  const iyzipay = client || await createClient();
  return callIyzipay(iyzipay.cancel, {
    locale: 'tr',
    conversationId: randomUUID(),
    paymentId,
    ip,
    reason: reason || 'buyer_request',
    description: description || 'Yönetici tarafından sipariş iptali',
  });
}

async function refundPayment({ paymentId, price, currency, ip }, client = null) {
  const iyzipay = client || await createClient();
  const payment = await retrieveIyzipay(iyzipay.payment, {
    locale: 'tr',
    conversationId: randomUUID(),
    paymentId,
  });
  if (payment?.status !== 'success') return payment;

  const transactions = (payment.itemTransactions || []).filter(tx => tx.paymentTransactionId);
  if (!transactions.length) {
    return { status: 'failure', errorMessage: 'İyzico ödeme kalemleri alınamadı.', retryable: false };
  }

  const completed = [];
  for (const transaction of transactions) {
    const transactionPrice = Number(transaction.paidPrice ?? transaction.price);
    if (!Number.isFinite(transactionPrice) || transactionPrice <= 0) {
      return {
        status: 'failure',
        errorMessage: 'İyzico ödeme kalemi iade tutarı geçersiz.',
        partial: completed.length > 0,
        completed,
      };
    }

    let result;
    try {
      result = await callIyzipay(iyzipay.refund, {
        locale: 'tr',
        conversationId: randomUUID(),
        paymentTransactionId: transaction.paymentTransactionId,
        price: String(transactionPrice),
        currency: currency || payment.currency || 'TRY',
        ip,
      });
    } catch (err) {
      err.partial = completed.length > 0;
      err.completed = completed;
      throw err;
    }

    if (result?.status !== 'success') {
      return { ...result, partial: completed.length > 0, completed };
    }
    completed.push(result);
  }

  return {
    status: 'success',
    paymentId,
    price: completed.reduce((sum, item) => sum + Number(item.price || 0), 0) || Number(price),
    currency: currency || payment.currency || 'TRY',
    refundHostReference: completed.map(item => item.refundHostReference).filter(Boolean).join(',') || null,
    itemRefunds: completed,
  };
}

module.exports = {
  cancelPayment,
  refundPayment,
};
