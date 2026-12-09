const test = require('node:test');
const assert = require('node:assert/strict');

const {
  hashAccountToken,
  createAccountToken,
  consumeAccountToken,
} = require('../services/accountTokens');

test('hesap tokenı veritabanına düz metin yerine hash olarak yazılır', async () => {
  const calls = [];
  const db = {
    query: async (sql, params) => {
      calls.push({ sql, params });
      return { rows: [] };
    },
  };

  const rawToken = await createAccountToken(db, {
    userId: 'customer-1',
    purpose: 'password_reset',
    ttlMinutes: 30,
  });

  assert.equal(rawToken.length, 64);
  assert.equal(calls.length, 2);
  assert.equal(calls[1].params[2], hashAccountToken(rawToken));
  assert.notEqual(calls[1].params[2], rawToken);
});

test('geçerli hesap tokenı tek kullanımlık olarak işaretlenir', async () => {
  const calls = [];
  const db = {
    query: async (sql, params) => {
      calls.push({ sql, params });
      if (sql.includes('FROM account_tokens')) {
        return { rows: [{ id: 'token-row-1', user_id: 'customer-1' }] };
      }
      return { rows: [] };
    },
  };
  const token = 'a'.repeat(64);

  const result = await consumeAccountToken(db, { token, purpose: 'email_verification' });

  assert.equal(result.user_id, 'customer-1');
  assert.equal(calls[0].params[0], hashAccountToken(token));
  assert.match(calls[1].sql, /used_at=NOW/);
});

test('biçimi veya amacı geçersiz token sorgulanmadan reddedilir', async () => {
  let queryCount = 0;
  const db = { query: async () => { queryCount += 1; return { rows: [] }; } };

  assert.equal(await consumeAccountToken(db, { token: 'kısa', purpose: 'password_reset' }), null);
  assert.equal(await consumeAccountToken(db, { token: 'a'.repeat(64), purpose: 'unknown' }), null);
  assert.equal(queryCount, 0);
});
