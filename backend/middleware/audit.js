const crypto = require('crypto');
const pool = require('../db');

const MUTATION_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const ACTION_BY_METHOD = { POST: 'create', PUT: 'update', PATCH: 'update', DELETE: 'delete' };

function normalizeAuditPath(originalUrl = '') {
  return String(originalUrl).split('?')[0].replace(/^\/api\/?/, '').slice(0, 300);
}

function deriveAuditTarget(path) {
  const parts = normalizeAuditPath(path).split('/').filter(Boolean);
  return {
    targetType: parts[0] || '',
    targetId: parts[1] && !['admin', 'logo', 'validate'].includes(parts[1]) ? parts[1].slice(0, 160) : '',
  };
}

function shouldAudit(req) {
  return req.user?.role === 'admin' && MUTATION_METHODS.has(req.method);
}

function hashIp(ip) {
  if (!ip) return '';
  return crypto.createHash('sha256').update(String(ip)).digest('hex').slice(0, 24);
}

function auditAdminMutations(req, res, next) {
  res.on('finish', () => {
    if (!shouldAudit(req)) return;
    const path = normalizeAuditPath(req.originalUrl);
    const target = deriveAuditTarget(path);
    pool.query(
      `INSERT INTO admin_audit_logs
         (request_id, actor_id, actor_email, method, path, action, target_type, target_id,
          status_code, ip_hash, user_agent, metadata)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb)`,
      [
        req.requestId || '',
        req.user.id,
        req.user.email || '',
        req.method,
        path,
        ACTION_BY_METHOD[req.method] || req.method.toLowerCase(),
        target.targetType,
        target.targetId,
        res.statusCode,
        hashIp(req.ip),
        String(req.get('user-agent') || '').slice(0, 300),
        JSON.stringify({
          successful: res.statusCode >= 200 && res.statusCode < 400,
          queryKeys: Object.keys(req.query || {}).slice(0, 20),
        }),
      ]
    ).catch(error => console.error('[audit] Kayıt oluşturulamadı:', error.message));
  });
  next();
}

module.exports = {
  normalizeAuditPath,
  deriveAuditTarget,
  shouldAudit,
  hashIp,
  auditAdminMutations,
};
