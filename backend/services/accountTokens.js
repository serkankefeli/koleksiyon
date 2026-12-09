const crypto = require('crypto');

const PURPOSES = new Set(['email_verification', 'password_reset']);

function hashAccountToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

async function createAccountToken(db, { userId, purpose, ttlMinutes }) {
  if (!PURPOSES.has(purpose)) throw new Error('Geçersiz hesap token amacı.');
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashAccountToken(rawToken);

  await db.query(
    'UPDATE account_tokens SET used_at=NOW() WHERE user_id=$1 AND purpose=$2 AND used_at IS NULL',
    [userId, purpose]
  );
  await db.query(
    `INSERT INTO account_tokens (user_id, purpose, token_hash, expires_at)
     VALUES ($1,$2,$3,NOW() + ($4 * INTERVAL '1 minute'))`,
    [userId, purpose, tokenHash, ttlMinutes]
  );
  return rawToken;
}

async function consumeAccountToken(db, { token, purpose }) {
  if (!PURPOSES.has(purpose) || typeof token !== 'string' || token.length !== 64) return null;
  const tokenHash = hashAccountToken(token);
  const { rows } = await db.query(
    `SELECT id, user_id
       FROM account_tokens
      WHERE token_hash=$1 AND purpose=$2 AND used_at IS NULL AND expires_at > NOW()
      FOR UPDATE`,
    [tokenHash, purpose]
  );
  if (!rows.length) return null;
  await db.query('UPDATE account_tokens SET used_at=NOW() WHERE id=$1', [rows[0].id]);
  return rows[0];
}

module.exports = { hashAccountToken, createAccountToken, consumeAccountToken };
