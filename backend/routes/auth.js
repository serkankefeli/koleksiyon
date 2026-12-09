const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { JWT_SECRET } = require('../middleware/auth');
const pool = require('../db');
const { mapUser } = require('../utils/mappers');
const { setSessionCookie, clearSessionCookie } = require('../utils/sessionCookie');

// POST /api/auth/login — sadece admin panel girişi (müşteri girişi: /api/customer-auth/login)
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password)
      return res.status(400).json({ message: 'E-posta ve şifre zorunludur.' });

    const { rows } = await pool.query('SELECT * FROM users WHERE email=$1', [email.toLowerCase()]);
    const user = rows[0];
    if (!user)
      return res.status(401).json({ message: 'E-posta veya şifre hatalı.' });

    const match = await bcrypt.compare(password, user.password);
    if (!match)
      return res.status(401).json({ message: 'E-posta veya şifre hatalı.' });

    if (user.role !== 'admin')
      return res.status(403).json({ message: 'Bu giriş yalnızca admin hesapları içindir.' });

    if (!user.active)
      return res.status(403).json({ message: 'Hesap devre dışı.' });

    const token = jwt.sign(
      {
        id: user.id,
        email: user.email,
        role: user.role,
        name: user.name,
        tokenVersion: user.token_version || 0,
        adminRole: user.admin_role || undefined,
        adminPermissions: Array.isArray(user.admin_permissions) ? user.admin_permissions : [],
      },
      JWT_SECRET,
      { expiresIn: '7d', algorithm: 'HS256' }
    );

    res.setHeader('Cache-Control', 'no-store');
    setSessionCookie(res, token, 12 * 60 * 60 * 1000);
    res.json({ user: mapUser(user) });
  } catch (err) {
    console.error('Login error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

router.post('/logout', require('../middleware/auth').authenticate, (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  clearSessionCookie(res);
  res.status(204).end();
});

router.get('/me', require('../middleware/auth').authenticate, async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM users WHERE id=$1', [req.user.id]);
    if (rows.length === 0) return res.status(404).json({ message: 'Kullanıcı bulunamadı.' });
    res.json(mapUser(rows[0]));
  } catch (err) {
    console.error('Me error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

module.exports = router;
