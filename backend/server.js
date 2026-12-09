const path = require('path');
try {
  require('dotenv').config({ path: path.join(__dirname, '.env') });
  require('dotenv').config({ path: path.join(__dirname, '../.env') });
  require('dotenv').config();
} catch (e) { /* dotenv yüklü değilse atla */ }

const express = require('express');
const cors = require('cors');
const fs = require('fs');
const rateLimit = require('express-rate-limit');

const app = express();
const PORT = process.env.PORT || 4000;
const { softAuth } = require('./middleware/auth');
const { auditAdminMutations } = require('./middleware/audit');
const { requestContext, operationalErrorHandler } = require('./utils/operational');
const { checkReadiness } = require('./services/readiness');

app.set('trust proxy', 1);
app.use(requestContext);

// Güvenlik header'ları (helmet yerine elle) — iyzico iframe/script'lerine izin verir
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (process.env.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self' 'unsafe-inline' https://*.iyzipay.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; frame-src https://*.iyzipay.com https://*.bkm.com.tr"
  );
  res.removeHeader('X-Powered-By');
  next();
});

app.use(cors({
  origin: [
    'http://localhost:5173',
    'https://koleksiyon.me',
    'https://www.koleksiyon.me',
  ],
  credentials: true,
}));

app.use(express.json({ limit: '1mb' }));
// İyzico callback application/x-www-form-urlencoded gönderir
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// HttpOnly oturum çereziyle gelen yazma istekleri yalnızca uygulamanın
// XMLHttpRequest/fetch istemcisinden kabul edilir. Bearer kullanan API
// istemcileri ve harici ödeme/kargo callback'leri bu kontrolden muaftır.
app.use('/api', (req, res, next) => {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) return next();
  if (req.headers.authorization?.startsWith('Bearer ')) return next();
  if (!String(req.headers.cookie || '').includes('koleksiyon_session=')) return next();
  if (req.path === '/checkout/iyzico-callback' || req.path.startsWith('/shipping/webhooks/')) return next();
  if (req.get('x-requested-with') !== 'XMLHttpRequest') {
    return res.status(403).json({ message: 'Geçersiz istek kaynağı.' });
  }
  next();
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Çok fazla başarısız giriş denemesi. Lütfen 15 dakika bekleyin.' },
});
app.use('/api/auth/login', authLimiter);
app.use('/api/customer-auth/login', authLimiter);
app.use('/api/customer-auth/register', authLimiter);
app.use('/api/customer-auth/forgot-password', authLimiter);
app.use('/api/customer-auth/reset-password', authLimiter);
app.use('/api/customer-auth/resend-verification', authLimiter);
app.use('/api/customer-auth/verify-email', authLimiter);

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Çok fazla istek. Lütfen biraz bekleyin.' },
});
const contactLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Çok fazla iletişim mesajı gönderdiniz. Lütfen daha sonra tekrar deneyin.' },
});
const orderLookupLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Çok fazla sipariş sorgusu yaptınız. Lütfen daha sonra tekrar deneyin.' },
});
app.post('/api/contact', contactLimiter);
app.use('/api/checkout/order', orderLookupLimiter);
app.use('/api/', apiLimiter);

app.use('/', require('./routes/seo'));

app.use('/api', softAuth);
app.use('/api', auditAdminMutations);

app.use('/api/auth', require('./routes/auth'));
app.use('/api/customer-auth', require('./routes/customerAuth'));
app.use('/api/customers', require('./routes/customers'));
app.use('/api/admin-customers', require('./routes/adminCustomers'));
app.use('/api/admin-users', require('./routes/adminUsers'));
app.use('/api/categories', require('./routes/categories'));
app.use('/api/products', require('./routes/products'));
app.use('/api/catalog', require('./routes/catalog'));
app.use('/api/checkout', require('./routes/checkout'));
app.use('/api/orders', require('./routes/orders'));
app.use('/api/settings', require('./routes/settings'));
app.use('/api/shipping', require('./routes/shipping'));
app.use('/api/contracts', require('./routes/contracts'));
app.use('/api/coupons', require('./routes/coupons'));
app.use('/api/reviews', require('./routes/reviews'));
app.use('/api/contact', require('./routes/contact'));
app.use('/api/feeds', require('./routes/feeds'));
app.use('/api/returns', require('./routes/returns'));
app.use('/api/stock-notifications', require('./routes/stockNotifications'));
app.use('/api/blog', require('./routes/blog'));
app.use('/api/insights', require('./routes/insights'));
app.use('/api/audit-logs', require('./routes/auditLogs'));
app.use('/api/marketplace', require('./routes/marketplace'));

// Statik dosya servisi (ürün görselleri) — path traversal koruması ile
const uploadsDir = path.resolve(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
app.use('/uploads', (req, res, next) => {
  const requested = path.resolve(uploadsDir, req.path.replace(/^\//, ''));
  if (!requested.startsWith(uploadsDir + path.sep) && requested !== uploadsDir) {
    return res.status(403).json({ message: 'Erişim reddedildi.' });
  }
  if (/^\/logo\/[^/]+\.svg$/i.test(req.path)) {
    res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; sandbox");
    res.setHeader('X-Content-Type-Options', 'nosniff');
  }
  next();
}, express.static(uploadsDir, {
  dotfiles: 'deny',
  etag: true,
  immutable: true,
  maxAge: '1y',
}));

app.get('/api/health', (req, res) => res.json({ status: 'ok', time: new Date() }));
app.get('/api/ready', async (req, res) => {
  const readiness = await checkReadiness();
  res.status(readiness.ready ? 200 : 503).json({
    status: readiness.ready ? 'ready' : 'not_ready',
    checks: readiness.checks,
    warnings: readiness.warnings,
    time: new Date(),
  });
});

// eslint-disable-next-line no-unused-vars
app.use(operationalErrorHandler);

require('./jobs/expirePendingOrders');

app.listen(PORT, () => {
  console.log('koleksiyon.me Backend çalışıyor -> http://localhost:' + PORT);
});
