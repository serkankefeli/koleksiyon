const crypto = require('crypto');
const pool = require('../db');

function sanitizeErrorMessage(value) {
  return String(value || 'Bilinmeyen hata')
    .replace(/postgres(?:ql)?:\/\/[^\s]+/gi, '[DATABASE_URL]')
    .replace(/(password|secret|token|authorization)\s*[=:]\s*[^\s,;]+/gi, '$1=[REDACTED]')
    .replace(/Bearer\s+[A-Za-z0-9._~-]+/gi, 'Bearer [REDACTED]')
    .slice(0, 1000);
}

function recordAppError({ requestId = null, method = '', path = '', statusCode = 500, error }) {
  const errorName = String(error?.name || 'Error').slice(0, 120);
  const errorMessage = sanitizeErrorMessage(error?.message || error);
  return pool.query(
    `INSERT INTO app_error_logs
       (request_id, method, path, status_code, error_name, error_message)
     VALUES ($1,$2,$3,$4,$5,$6)`,
    [requestId, String(method).slice(0, 12), String(path).split('?')[0].slice(0, 300), statusCode, errorName, errorMessage]
  );
}

function requestContext(req, res, next) {
  req.requestId = String(req.get('x-request-id') || '').match(/^[A-Za-z0-9_-]{8,80}$/)
    ? req.get('x-request-id')
    : crypto.randomUUID();
  res.setHeader('X-Request-Id', req.requestId);
  res.on('finish', () => {
    if (res.statusCode < 500 || req.errorRecorded || req.originalUrl.split('?')[0] === '/api/ready') return;
    req.errorRecorded = true;
    recordAppError({
      requestId: req.requestId,
      method: req.method,
      path: req.originalUrl,
      statusCode: res.statusCode,
      error: new Error('İşlenen istek 5xx yanıtıyla tamamlandı.'),
    }).catch(error => console.error('[error-log] Kayıt oluşturulamadı:', error.message));
  });
  next();
}

function operationalErrorHandler(err, req, res, next) {
  req.errorRecorded = true;
  recordAppError({
    requestId: req.requestId,
    method: req.method,
    path: req.originalUrl,
    statusCode: 500,
    error: err,
  }).catch(logError => console.error('[error-log] Kayıt oluşturulamadı:', logError.message));
  console.error(`[${req.requestId || 'no-request-id'}] Unhandled error:`, sanitizeErrorMessage(err?.message));
  if (res.headersSent) return next(err);
  res.status(500).json({ message: 'Sunucu hatası.', requestId: req.requestId });
}

module.exports = {
  sanitizeErrorMessage,
  recordAppError,
  requestContext,
  operationalErrorHandler,
};
