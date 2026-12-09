const SESSION_COOKIE = 'koleksiyon_session';

function parseCookies(header = '') {
  return String(header).split(';').reduce((cookies, pair) => {
    const index = pair.indexOf('=');
    if (index < 1) return cookies;
    const key = pair.slice(0, index).trim();
    try {
      cookies[key] = decodeURIComponent(pair.slice(index + 1).trim());
    } catch {
      cookies[key] = '';
    }
    return cookies;
  }, {});
}

function getSessionToken(req) {
  const authorization = String(req.headers.authorization || '');
  if (authorization.startsWith('Bearer ')) return authorization.slice(7).trim();
  return parseCookies(req.headers.cookie)[SESSION_COOKIE] || '';
}

function cookieOptions(maxAge) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge,
  };
}

function setSessionCookie(res, token, maxAge) {
  res.cookie(SESSION_COOKIE, token, cookieOptions(maxAge));
}

function clearSessionCookie(res) {
  const options = cookieOptions(0);
  delete options.maxAge;
  res.clearCookie(SESSION_COOKIE, options);
}

module.exports = {
  SESSION_COOKIE,
  parseCookies,
  getSessionToken,
  cookieOptions,
  setSessionCookie,
  clearSessionCookie,
};
