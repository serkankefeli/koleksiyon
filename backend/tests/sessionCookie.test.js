const test = require('node:test');
const assert = require('node:assert/strict');
const {
  SESSION_COOKIE,
  parseCookies,
  getSessionToken,
  cookieOptions,
} = require('../utils/sessionCookie');

test('oturum çerezi güvenli biçimde ayrıştırılır', () => {
  assert.deepEqual(parseCookies('theme=dark; koleksiyon_session=abc%20123'), {
    theme: 'dark',
    koleksiyon_session: 'abc 123',
  });
});

test('Bearer token çerezden önce gelir ve geriye dönük API uyumluluğu korunur', () => {
  const req = { headers: { authorization: 'Bearer api-token', cookie: `${SESSION_COOKIE}=cookie-token` } };
  assert.equal(getSessionToken(req), 'api-token');
});

test('tarayıcı oturum çerezi HttpOnly ve SameSite olarak ayarlanır', () => {
  const previous = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  const options = cookieOptions(1000);
  assert.equal(options.httpOnly, true);
  assert.equal(options.secure, true);
  assert.equal(options.sameSite, 'lax');
  assert.equal(options.path, '/');
  process.env.NODE_ENV = previous;
});
