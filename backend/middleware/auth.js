const jwt = require('jsonwebtoken');
const { getSessionToken } = require('../utils/sessionCookie');
const { hasPermission, permissionForRequest } = require('../utils/adminPermissions');

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  console.error('FATAL: JWT_SECRET environment variable is not set. Refusing to start.');
  process.exit(1);
}
if (JWT_SECRET.length < 32) {
  console.error('FATAL: JWT_SECRET must be at least 32 characters long.');
  process.exit(1);
}

const ALLOWED_ROLES = ['admin', 'customer'];

const pool = require('../db');

async function isMaintenanceMode() {
  try {
    const { rows } = await pool.query("SELECT value FROM app_config WHERE key='settings'");
    return !!(rows[0]?.value?.maintenanceMode);
  } catch {
    return false;
  }
}

const authenticate = async (req, res, next) => {
  const token = getSessionToken(req);
  if (!token) {
    return res.status(401).json({ message: 'Token bulunamadı.' });
  }
  // Global softAuth tokenı zaten imza, rol, hesap durumu ve sürümle doğruladıysa
  // aynı istekte ikinci kez veritabanı sorgusu yapma.
  if (req.user) {
    if (req.user.role !== 'admin' && await isMaintenanceMode()) {
      return res.status(503).json({ message: 'Sistem bakımda. Lütfen daha sonra tekrar deneyin.' });
    }
    return next();
  }
  try {
    const decoded = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
    if (!ALLOWED_ROLES.includes(decoded.role)) {
      return res.status(401).json({ message: 'Geçersiz token rol bilgisi.' });
    }
    const { rows } = await pool.query(
      'SELECT role, active, token_version, admin_role, admin_permissions FROM users WHERE id=$1',
      [decoded.id]
    );
    const account = rows[0];
    if (!account || !account.active || account.role !== decoded.role) {
      return res.status(401).json({ message: 'Hesap oturumu artık geçerli değil.' });
    }
    if (Number(account.token_version || 0) !== Number(decoded.tokenVersion || 0)) {
      return res.status(401).json({ message: 'Oturum sonlandırılmış. Lütfen tekrar giriş yapın.' });
    }
    if (decoded.role !== 'admin' && await isMaintenanceMode()) {
      return res.status(503).json({ message: 'Sistem bakımda. Lütfen daha sonra tekrar deneyin.' });
    }
    req.user = {
      ...decoded,
      adminRole: account.admin_role || undefined,
      adminPermissions: Array.isArray(account.admin_permissions) ? account.admin_permissions : [],
    };
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Geçersiz veya süresi dolmuş token.' });
  }
};

// Token varsa decode et, yoksa sessizce geç (public endpoint'ler için)
const softAuth = async (req, res, next) => {
  const token = getSessionToken(req);
  if (!token) return next();
  try {
    const decoded = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
    if (!ALLOWED_ROLES.includes(decoded.role)) return next();
    const { rows } = await pool.query(
      'SELECT role, active, token_version, admin_role, admin_permissions FROM users WHERE id=$1',
      [decoded.id]
    );
    const account = rows[0];
    if (
      account?.active &&
      account.role === decoded.role &&
      Number(account.token_version || 0) === Number(decoded.tokenVersion || 0)
    ) req.user = {
      ...decoded,
      adminRole: account.admin_role || undefined,
      adminPermissions: Array.isArray(account.admin_permissions) ? account.admin_permissions : [],
    };
  } catch {}
  next();
};

const requireAdmin = (req, res, next) => {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ message: 'Bu işlem için admin yetkisi gereklidir.' });
  }
  const permission = permissionForRequest(req);
  if (permission && !hasPermission(req.user, permission)) {
    return res.status(403).json({ message: `Admin permission required: ${permission}` });
  }
  next();
};

const requireCustomer = (req, res, next) => {
  if (req.user?.role !== 'customer') {
    return res.status(403).json({ message: 'Bu işlem için müşteri girişi gereklidir.' });
  }
  next();
};

module.exports = { authenticate, softAuth, requireAdmin, requireCustomer, isMaintenanceMode, JWT_SECRET };
