const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const router = express.Router();
const pool = require('../db');
const { authenticate, requireAdmin, JWT_SECRET } = require('../middleware/auth');
const { setSessionCookie } = require('../utils/sessionCookie');
const { ADMIN_ROLES, normalizeRole, roleOptions } = require('../utils/adminPermissions');

router.use(authenticate, requireAdmin);

function mapAdmin(row) {
  const adminRole = normalizeRole(row.admin_role);
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone || '',
    role: row.role,
    adminRole,
    adminRoleLabel: ADMIN_ROLES[adminRole].label,
    adminPermissions: Array.isArray(row.admin_permissions) ? row.admin_permissions : [],
    active: !!row.active,
    emailVerified: !!row.email_verified_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function validateProfile(body) {
  const name = String(body.name || '').trim().slice(0, 120);
  const email = String(body.email || '').trim().toLowerCase().slice(0, 240);
  const phone = String(body.phone || '').trim().slice(0, 40);
  if (name.length < 2) return { error: 'Ad soyad en az 2 karakter olmalıdır.' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: 'Geçerli bir e-posta adresi girin.' };
  return { name, email, phone };
}

function passwordError(password) {
  if (typeof password !== 'string' || password.length < 12) return 'Admin parolası en az 12 karakter olmalıdır.';
  return '';
}

function requireOwner(req, res, next) {
  if (req.user?.adminRole !== 'owner') {
    return res.status(403).json({ message: 'Yönetici hesaplarını yalnızca sahip rolü yönetebilir.' });
  }
  next();
}

router.get('/roles', (req, res) => res.json({ roles: roleOptions() }));

router.get('/me', async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, name, email, phone, role, admin_role, admin_permissions, active, email_verified_at, created_at, updated_at
       FROM users WHERE id=$1 AND role='admin'`,
      [req.user.id]
    );
    if (!rows.length) return res.status(404).json({ message: 'Yönetici hesabı bulunamadı.' });
    res.json({ user: mapAdmin(rows[0]) });
  } catch (error) {
    console.error('Admin self GET error:', error.message);
    res.status(500).json({ message: 'Yönetici hesabı yüklenemedi.' });
  }
});

router.put('/me', async (req, res) => {
  const profile = validateProfile(req.body || {});
  if (profile.error) return res.status(400).json({ message: profile.error });
  const currentPassword = String(req.body.currentPassword || '');
  const newPassword = String(req.body.newPassword || '');
  try {
    const existing = await pool.query('SELECT * FROM users WHERE id=$1 AND role=\'admin\'', [req.user.id]);
    if (!existing.rows.length) return res.status(404).json({ message: 'Yönetici hesabı bulunamadı.' });
    let passwordHash = existing.rows[0].password;
    if (newPassword) {
      const error = passwordError(newPassword);
      if (error) return res.status(400).json({ message: error });
      if (!currentPassword || !(await bcrypt.compare(currentPassword, existing.rows[0].password))) {
        return res.status(401).json({ message: 'Mevcut parola hatalı.' });
      }
      passwordHash = await bcrypt.hash(newPassword, 12);
    }
    const { rows } = await pool.query(
      `UPDATE users
       SET name=$2, email=$3, phone=$4, password=$5,
           token_version=CASE WHEN $5 <> password THEN token_version+1 ELSE token_version END,
           updated_at=NOW()
       WHERE id=$1 AND role='admin'
       RETURNING id, name, email, phone, role, admin_role, admin_permissions, active, email_verified_at, created_at, updated_at, token_version`,
      [req.user.id, profile.name, profile.email, profile.phone, passwordHash]
    );
    if (newPassword) {
      const user = rows[0];
      const token = jwt.sign(
        { id: user.id, email: user.email, role: user.role, name: user.name, tokenVersion: user.token_version, adminRole: user.admin_role },
        JWT_SECRET,
        { expiresIn: '7d', algorithm: 'HS256' }
      );
      setSessionCookie(res, token, 12 * 60 * 60 * 1000);
    }
    res.json({ user: mapAdmin(rows[0]), message: newPassword ? 'Profil ve parola güncellendi.' : 'Profil güncellendi.' });
  } catch (error) {
    if (error.code === '23505') return res.status(409).json({ message: 'Bu e-posta adresi zaten kullanılıyor.' });
    console.error('Admin self PUT error:', error.message);
    res.status(500).json({ message: 'Profil güncellenemedi.' });
  }
});

router.get('/', async (req, res) => {
  try {
    const search = String(req.query.search || '').trim().slice(0, 100);
    const params = [];
    let where = "role='admin'";
    if (search) {
      params.push(`%${search}%`);
      where += ` AND (name ILIKE $1 OR email ILIKE $1 OR phone ILIKE $1)`;
    }
    const { rows } = await pool.query(
      `SELECT id, name, email, phone, role, admin_role, admin_permissions, active, email_verified_at, created_at, updated_at
       FROM users WHERE ${where} ORDER BY created_at ASC`,
      params
    );
    res.json({ users: rows.map(mapAdmin), roles: roleOptions(), total: rows.length });
  } catch (error) {
    console.error('Admin users GET error:', error.message);
    res.status(500).json({ message: 'Yönetici listesi yüklenemedi.' });
  }
});

router.post('/', requireOwner, async (req, res) => {
  const profile = validateProfile(req.body || {});
  if (profile.error) return res.status(400).json({ message: profile.error });
  const password = String(req.body.password || '');
  const passwordMessage = passwordError(password);
  if (passwordMessage) return res.status(400).json({ message: passwordMessage });
  const adminRole = normalizeRole(req.body.adminRole || 'admin');
  try {
    const hash = await bcrypt.hash(password, 12);
    const { rows } = await pool.query(
      `INSERT INTO users (name, email, phone, password, role, admin_role, admin_permissions, active, email_verified_at, updated_at)
       VALUES ($1,$2,$3,$4,'admin',$5,'[]'::jsonb,true,NOW(),NOW())
       RETURNING id, name, email, phone, role, admin_role, admin_permissions, active, email_verified_at, created_at, updated_at`,
      [profile.name, profile.email, profile.phone, hash, adminRole]
    );
    res.status(201).json({ user: mapAdmin(rows[0]), message: 'Yönetici hesabı oluşturuldu.' });
  } catch (error) {
    if (error.code === '23505') return res.status(409).json({ message: 'Bu e-posta adresi zaten kullanılıyor.' });
    console.error('Admin user POST error:', error.message);
    res.status(500).json({ message: 'Yönetici hesabı oluşturulamadı.' });
  }
});

router.put('/:id', requireOwner, async (req, res) => {
  if (req.params.id === req.user.id) return res.status(400).json({ message: 'Kendi rolünüzü veya durumunuzu bu ekrandan değiştiremezsiniz; profil bölümünü kullanın.' });
  const profile = validateProfile(req.body || {});
  if (profile.error) return res.status(400).json({ message: profile.error });
  const adminRole = normalizeRole(req.body.adminRole || 'admin');
  const active = typeof req.body.active === 'boolean' ? req.body.active : true;
  const password = String(req.body.password || '');
  if (password && passwordError(password)) return res.status(400).json({ message: passwordError(password) });
  try {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const current = await client.query('SELECT * FROM users WHERE id=$1 AND role=\'admin\' FOR UPDATE', [req.params.id]);
      if (!current.rows.length) {
        await client.query('ROLLBACK');
        return res.status(404).json({ message: 'Yönetici hesabı bulunamadı.' });
      }
      const old = current.rows[0];
      if (old.admin_role === 'owner' && (!active || adminRole !== 'owner')) {
        const owners = await client.query("SELECT COUNT(*)::int AS count FROM users WHERE role='admin' AND admin_role='owner' AND active=true AND id<>$1", [req.params.id]);
        if (Number(owners.rows[0].count) < 1) {
          await client.query('ROLLBACK');
          return res.status(400).json({ message: 'En az bir aktif sahip hesabı kalmalıdır.' });
        }
      }
      const hash = password ? await bcrypt.hash(password, 12) : old.password;
      const { rows } = await client.query(
        `UPDATE users SET name=$2, email=$3, phone=$4, admin_role=$5, active=$6, password=$7,
            token_version=token_version+1, updated_at=NOW()
         WHERE id=$1 AND role='admin'
         RETURNING id, name, email, phone, role, admin_role, admin_permissions, active, email_verified_at, created_at, updated_at`,
        [req.params.id, profile.name, profile.email, profile.phone, adminRole, active, hash]
      );
      await client.query('COMMIT');
      res.json({ user: mapAdmin(rows[0]), message: 'Yönetici hesabı güncellendi.' });
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    if (error.code === '23505') return res.status(409).json({ message: 'Bu e-posta adresi zaten kullanılıyor.' });
    console.error('Admin user PUT error:', error.message);
    res.status(500).json({ message: 'Yönetici hesabı güncellenemedi.' });
  }
});

module.exports = router;
