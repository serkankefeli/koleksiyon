const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { JWT_SECRET, authenticate } = require('../middleware/auth');
const pool = require('../db');
const { mapUser } = require('../utils/mappers');

function signCustomerToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role, name: user.name },
    JWT_SECRET,
    { expiresIn: '30d', algorithm: 'HS256' }
  );
}

// POST /api/customer-auth/register
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, phone } = req.body;
    if (!name || !email || !password)
      return res.status(400).json({ message: 'Ad, e-posta ve şifre zorunludur.' });
    if (password.length < 6)
      return res.status(400).json({ message: 'Şifre en az 6 karakter olmalıdır.' });

    const normalizedEmail = email.toLowerCase();
    const { rows: existing } = await pool.query('SELECT id FROM users WHERE email=$1', [normalizedEmail]);
    if (existing.length)
      return res.status(409).json({ message: 'Bu e-posta zaten kayıtlı.' });

    const hash = await bcrypt.hash(password, 12);
    const { rows } = await pool.query(
      `INSERT INTO users (name, email, password, role, phone, active) VALUES ($1,$2,$3,'customer',$4,true) RETURNING *`,
      [name, normalizedEmail, hash, phone || '']
    );
    const user = rows[0];

    // Geçmişte misafir olarak aynı e-posta ile verilmiş siparişleri hesaba bağla
    await pool.query(
      'UPDATE orders SET customer_id=$1 WHERE customer_id IS NULL AND LOWER(customer_email)=LOWER($2)',
      [user.id, normalizedEmail]
    ).catch(() => {});

    res.status(201).json({ token: signCustomerToken(user), user: mapUser(user) });
  } catch (err) {
    console.error('Customer register error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

// POST /api/customer-auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password)
      return res.status(400).json({ message: 'E-posta ve şifre zorunludur.' });

    const { rows } = await pool.query('SELECT * FROM users WHERE email=$1', [email.toLowerCase()]);
    const user = rows[0];
    if (!user || user.role !== 'customer')
      return res.status(401).json({ message: 'E-posta veya şifre hatalı.' });

    const match = await bcrypt.compare(password, user.password);
    if (!match)
      return res.status(401).json({ message: 'E-posta veya şifre hatalı.' });
    if (!user.active)
      return res.status(403).json({ message: 'Hesap devre dışı.' });

    res.json({ token: signCustomerToken(user), user: mapUser(user) });
  } catch (err) {
    console.error('Customer login error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

router.post('/logout', authenticate, (req, res) => {
  res.status(204).end();
});

router.get('/me', authenticate, async (req, res) => {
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
