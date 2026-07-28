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

app.set('trust proxy', 1);

// Güvenlik header'ları (helmet yerine elle) — iyzico iframe/script'lerine izin verir
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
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

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Çok fazla istek. Lütfen biraz bekleyin.' },
});
app.use('/api/', apiLimiter);

app.use('/', require('./routes/seo'));

app.use('/api', softAuth);

app.use('/api/auth', require('./routes/auth'));
app.use('/api/customer-auth', require('./routes/customerAuth'));
app.use('/api/customers', require('./routes/customers'));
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

// Statik dosya servisi (ürün görselleri) — path traversal koruması ile
const uploadsDir = path.resolve(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
app.use('/uploads', (req, res, next) => {
  const requested = path.resolve(uploadsDir, req.path.replace(/^\//, ''));
  if (!requested.startsWith(uploadsDir + path.sep) && requested !== uploadsDir) {
    return res.status(403).json({ message: 'Erişim reddedildi.' });
  }
  next();
}, express.static(uploadsDir));

app.get('/api/health', (req, res) => res.json({ status: 'ok', time: new Date() }));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ message: 'Sunucu hatası.' });
});

require('./jobs/expirePendingOrders');

app.listen(PORT, () => {
  console.log('koleksiyon.me Backend çalışıyor -> http://localhost:' + PORT);
});
