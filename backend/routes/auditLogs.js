const express = require('express');
const router = express.Router();
const pool = require('../db');
const { authenticate, requireAdmin } = require('../middleware/auth');

router.use(authenticate, requireAdmin);

router.get('/', async (req, res) => {
  try {
    const search = String(req.query.search || '').trim().slice(0, 100);
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const pageSize = Math.min(Math.max(parseInt(req.query.pageSize, 10) || 50, 1), 100);
    const offset = (page - 1) * pageSize;
    const params = search ? [`%${search}%`] : [];
    const where = search
      ? 'WHERE actor_email ILIKE $1 OR path ILIKE $1 OR target_id ILIKE $1'
      : '';
    const countResult = await pool.query(`SELECT COUNT(*)::int AS count FROM admin_audit_logs ${where}`, params);
    params.push(pageSize, offset);
    const limitIndex = search ? 2 : 1;
    const { rows } = await pool.query(
      `SELECT id, request_id, actor_email, method, path, action, target_type, target_id,
              status_code, metadata, created_at
       FROM admin_audit_logs
       ${where}
       ORDER BY created_at DESC
       LIMIT $${limitIndex} OFFSET $${limitIndex + 1}`,
      params
    );
    const total = Number(countResult.rows[0].count);
    res.json({
      logs: rows.map(row => ({
        id: row.id,
        requestId: row.request_id,
        actorEmail: row.actor_email,
        method: row.method,
        path: row.path,
        action: row.action,
        targetType: row.target_type,
        targetId: row.target_id,
        statusCode: row.status_code,
        successful: row.metadata?.successful === true,
        createdAt: row.created_at,
      })),
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize) || 1,
    });
  } catch (error) {
    console.error('Audit logs GET error:', error.message);
    res.status(500).json({ message: 'İşlem kayıtları yüklenemedi.' });
  }
});

router.get('/errors/recent', async (req, res) => {
  try {
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 100);
    const { rows } = await pool.query(
      `SELECT id, request_id, method, path, status_code, error_name, error_message, created_at
       FROM app_error_logs ORDER BY created_at DESC LIMIT $1`,
      [limit]
    );
    res.json(rows.map(row => ({
      id: row.id,
      requestId: row.request_id,
      method: row.method,
      path: row.path,
      statusCode: row.status_code,
      errorName: row.error_name,
      errorMessage: row.error_message,
      createdAt: row.created_at,
    })));
  } catch (error) {
    console.error('Error logs GET error:', error.message);
    res.status(500).json({ message: 'Hata kayıtları yüklenemedi.' });
  }
});

module.exports = router;
