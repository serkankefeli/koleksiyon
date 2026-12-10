const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { JWT_SECRET, authenticate, requireCustomer } = require('../middleware/auth');
const pool = require('../db');
const { mapUser } = require('../utils/mappers');
const { sendMail } = require('../utils/mailer');
const escapeHtml = require('../utils/escapeHtml');
const { createAccountToken, consumeAccountToken } = require('../services/accountTokens');
const { setSessionCookie, clearSessionCookie } = require('../utils/sessionCookie');

const GENERIC_RESET_MESSAGE = 'E-posta kayıtlıysa şifre sıfırlama bağlantısı gönderildi.';
const GENERIC_VERIFY_MESSAGE = 'Hesap uygunsa doğrulama e-postası gönderildi.';

async function getSiteUrl() {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/$/, '');
  try {
    const { rows } = await pool.query("SELECT value FROM app_config WHERE key='settings'");
    return String(rows[0]?.value?.siteUrl || 'https://koleksiyon.me').replace(/\/$/, '');
  } catch {
    return 'https://koleksiyon.me';
  }
}

async function sendActionEmail({ user, purpose, token }) {
  const siteUrl = await getSiteUrl();
  const isVerification = purpose === 'email_verification';
  const path = isVerification ? '/hesap/e-posta-dogrula' : '/hesap/sifre-sifirla';
  const actionUrl = `${siteUrl}${path}?token=${encodeURIComponent(token)}`;
  const title = isVerification ? 'E-posta Adresinizi Doğrulayın' : 'Şifrenizi Sıfırlayın';
  const description = isVerification
    ? 'Hesabınızı etkinleştirmek için aşağıdaki bağlantıyı kullanın.'
    : 'Şifrenizi yenilemek için aşağıdaki bağlantıyı kullanın. Bu bağlantı 30 dakika geçerlidir.';
  const html = `
    <div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;color:#1d2939;line-height:1.6">
      <h2>${title}</h2>
      <p>Merhaba ${escapeHtml(user.name)},</p>
      <p>${description}</p>
      <p style="margin:24px 0">
        <a href="${escapeHtml(actionUrl)}" style="display:inline-block;padding:12px 20px;border-radius:8px;background:#ff7a00;color:#fff;text-decoration:none;font-weight:bold">
          ${isVerification ? 'E-postamı Doğrula' : 'Şifremi Sıfırla'}
        </a>
      </p>
      <p style="font-size:12px;color:#667085">Bu işlemi siz istemediyseniz bu e-postayı yok sayabilirsiniz.</p>
    </div>`;
  await sendMail(user.email, title, html);
}

function signCustomerToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role, name: user.name, tokenVersion: user.token_version || 0 },
    JWT_SECRET,
    { expiresIn: '30d', algorithm: 'HS256' }
  );
}

// POST /api/customer-auth/register
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, phone } = req.body;
    if (!name || typeof email !== 'string' || typeof password !== 'string')
      return res.status(400).json({ message: 'Ad, e-posta ve şifre zorunludur.' });
    if (password.length < 8)
      return res.status(400).json({ message: 'Şifre en az 8 karakter olmalıdır.' });

    const normalizedEmail = email.trim().toLowerCase();
    const { rows: existing } = await pool.query('SELECT id FROM users WHERE email=$1', [normalizedEmail]);
    if (existing.length)
      return res.status(409).json({ message: 'Bu e-posta zaten kayıtlı.' });

    const hash = await bcrypt.hash(password, 12);
    const { rows } = await pool.query(
      `INSERT INTO users (name, email, password, role, phone, active) VALUES ($1,$2,$3,'customer',$4,true) RETURNING *`,
      [name, normalizedEmail, hash, phone || '']
    );
    const user = rows[0];
    const verificationToken = await createAccountToken(pool, {
      userId: user.id,
      purpose: 'email_verification',
      ttlMinutes: 24 * 60,
    });
    try {
      await sendActionEmail({ user, purpose: 'email_verification', token: verificationToken });
    } catch (mailError) {
      console.error('[customer-auth] Doğrulama e-postası gönderilemedi:', mailError.message);
    }

    // Geçmişte misafir olarak aynı e-posta ile verilmiş siparişleri hesaba bağla
    await pool.query(
      'UPDATE orders SET customer_id=$1 WHERE customer_id IS NULL AND LOWER(customer_email)=LOWER($2)',
      [user.id, normalizedEmail]
    ).catch(() => {});

    res.status(201).json({
      requiresEmailVerification: true,
      message: 'Hesabınız oluşturuldu. E-posta adresinize gönderilen bağlantıyla hesabınızı doğrulayın.',
    });
  } catch (err) {
    console.error('Customer register error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

// POST /api/customer-auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (typeof email !== 'string' || typeof password !== 'string' || !email || !password)
      return res.status(400).json({ message: 'E-posta ve şifre zorunludur.' });

    const { rows } = await pool.query('SELECT * FROM users WHERE email=$1', [email.toLowerCase()]);
    const user = rows[0];
    if (!user)
      return res.status(404).json({
        code: 'ACCOUNT_NOT_FOUND',
        message: 'Bu e-posta adresiyle kayıtlı bir kullanıcı bulunamadı.',
      });
    if (user.role !== 'customer') {
      // Yönetici bilgileri müşteri girişine yazılırsa: şifre doğruysa
      // arayüz yönetici girişine geçsin diye ayrı bir kod döndür.
      const adminMatch = await bcrypt.compare(password, user.password);
      if (!adminMatch)
        return res.status(401).json({ message: 'E-posta veya şifre hatalı.' });
      return res.status(409).json({
        code: 'ADMIN_ACCOUNT',
        message: 'Bu bir yönetici hesabı. Yönetici paneline geçiliyor…',
      });
    }

    const match = await bcrypt.compare(password, user.password);
    if (!match)
      return res.status(401).json({ message: 'E-posta veya şifre hatalı.' });
    if (!user.active)
      return res.status(403).json({ message: 'Hesap devre dışı.' });
    if (!user.email_verified_at)
      return res.status(403).json({
        code: 'EMAIL_NOT_VERIFIED',
        message: 'Giriş yapmadan önce e-posta adresinizi doğrulayın.',
      });

    res.setHeader('Cache-Control', 'no-store');
    setSessionCookie(res, signCustomerToken(user), 30 * 24 * 60 * 60 * 1000);
    res.json({ user: mapUser(user) });
  } catch (err) {
    console.error('Customer login error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

router.post('/forgot-password', async (req, res) => {
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!email) return res.status(200).json({ message: GENERIC_RESET_MESSAGE });
    const { rows } = await pool.query(
      "SELECT id, name, email FROM users WHERE email=$1 AND role='customer' AND active=true",
      [email]
    );
    const user = rows[0];
    if (user) {
      const token = await createAccountToken(pool, {
        userId: user.id,
        purpose: 'password_reset',
        ttlMinutes: 30,
      });
      try {
        await sendActionEmail({ user, purpose: 'password_reset', token });
      } catch (mailError) {
        console.error('[customer-auth] Şifre sıfırlama e-postası gönderilemedi:', mailError.message);
      }
    }
    res.json({ message: GENERIC_RESET_MESSAGE });
  } catch (err) {
    console.error('Forgot password error:', err.message);
    res.status(500).json({ message: 'İşlem şu anda tamamlanamadı.' });
  }
});

router.post('/reset-password', async (req, res) => {
  const token = req.body?.token;
  const password = req.body?.password;
  if (typeof password !== 'string' || password.length < 8)
    return res.status(400).json({ message: 'Yeni şifre en az 8 karakter olmalıdır.' });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const accountToken = await consumeAccountToken(client, { token, purpose: 'password_reset' });
    if (!accountToken) {
      await client.query('ROLLBACK');
      return res.status(400).json({ message: 'Bağlantı geçersiz veya süresi dolmuş.' });
    }
    const hash = await bcrypt.hash(password, 12);
    await client.query(
      "UPDATE users SET password=$1, token_version=token_version+1 WHERE id=$2 AND role='customer'",
      [hash, accountToken.user_id]
    );
    await client.query(
      'UPDATE account_tokens SET used_at=NOW() WHERE user_id=$1 AND used_at IS NULL',
      [accountToken.user_id]
    );
    await client.query('COMMIT');
    res.json({ message: 'Şifreniz yenilendi. Tüm eski oturumlar sonlandırıldı.' });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Reset password error:', err.message);
    res.status(500).json({ message: 'Şifre yenilenemedi.' });
  } finally {
    client.release();
  }
});

router.post('/verify-email', async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const accountToken = await consumeAccountToken(client, {
      token: req.body?.token,
      purpose: 'email_verification',
    });
    if (!accountToken) {
      await client.query('ROLLBACK');
      return res.status(400).json({ message: 'Doğrulama bağlantısı geçersiz veya süresi dolmuş.' });
    }
    await client.query(
      "UPDATE users SET email_verified_at=COALESCE(email_verified_at, NOW()) WHERE id=$1 AND role='customer'",
      [accountToken.user_id]
    );
    await client.query('COMMIT');
    res.json({ message: 'E-posta adresiniz doğrulandı. Artık giriş yapabilirsiniz.' });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Verify email error:', err.message);
    res.status(500).json({ message: 'E-posta doğrulanamadı.' });
  } finally {
    client.release();
  }
});

router.post('/resend-verification', async (req, res) => {
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const { rows } = email
      ? await pool.query(
        "SELECT id, name, email FROM users WHERE email=$1 AND role='customer' AND active=true AND email_verified_at IS NULL",
        [email]
      )
      : { rows: [] };
    const user = rows[0];
    if (user) {
      const token = await createAccountToken(pool, {
        userId: user.id,
        purpose: 'email_verification',
        ttlMinutes: 24 * 60,
      });
      try {
        await sendActionEmail({ user, purpose: 'email_verification', token });
      } catch (mailError) {
        console.error('[customer-auth] Doğrulama e-postası tekrar gönderilemedi:', mailError.message);
      }
    }
    res.json({ message: GENERIC_VERIFY_MESSAGE });
  } catch (err) {
    console.error('Resend verification error:', err.message);
    res.status(500).json({ message: 'İşlem şu anda tamamlanamadı.' });
  }
});

router.post('/logout', authenticate, requireCustomer, (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  clearSessionCookie(res);
  res.status(204).end();
});

router.post('/logout-all', authenticate, requireCustomer, async (req, res) => {
  try {
    await pool.query('UPDATE users SET token_version=token_version+1 WHERE id=$1', [req.user.id]);
    res.setHeader('Cache-Control', 'no-store');
    clearSessionCookie(res);
    res.status(204).end();
  } catch (err) {
    console.error('Logout all error:', err.message);
    res.status(500).json({ message: 'Oturumlar sonlandırılamadı.' });
  }
});

router.get('/me', authenticate, requireCustomer, async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM users WHERE id=$1', [req.user.id]);
    if (!rows.length) return res.status(404).json({ message: 'Kullanıcı bulunamadı.' });
    res.json(mapUser(rows[0]));
  } catch (err) {
    console.error('Customer me error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

module.exports = router;
