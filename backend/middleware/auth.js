const jwt = require('jsonwebtoken');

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
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Token bulunamadı.' });
  }
  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
    if (!ALLOWED_ROLES.includes(decoded.role)) {
      return res.status(401).json({ message: 'Geçersiz token rol bilgisi.' });
    }
    if (decoded.role !== 'admin' && await isMaintenanceMode()) {
      return res.status(503).json({ message: 'Sistem bakımda. Lütfen daha sonra tekrar deneyin.' });
    }
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Geçersiz veya süresi dolmuş token.' });
  }
};

// Token varsa decode et, yoksa sessizce geç (public endpoint'ler için)
const softAuth = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return next();
  try {
    const decoded = jwt.verify(authHeader.split(' ')[1], JWT_SECRET, { algorithms: ['HS256'] });
    if (ALLOWED_ROLES.includes(decoded.role)) req.user = decoded;
  } catch {}
  next();
};

const requireAdmin = (req, res, next) => {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ message: 'Bu işlem için admin yetkisi gereklidir.' });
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
