const express = require('express');
const router = express.Router();
const pool = require('../db');
const { authenticate, requireAdmin } = require('../middleware/auth');
const { sendMail } = require('../utils/mailer');
const escapeHtml = require('../utils/escapeHtml');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ALLOWED_STATUSES = new Set(['new', 'read', 'resolved']);

function mapMessage(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    message: row.message,
    status: row.status,
    emailStatus: row.email_status,
    emailError: row.email_error,
    adminNote: row.admin_note || '',
    replySubject: row.reply_subject || '',
    replyBody: row.reply_body || '',
    repliedAt: row.replied_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

router.post('/', async (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const message = String(req.body.message || '').trim();

    if (name.length < 2 || name.length > 120 || !EMAIL_RE.test(email) || email.length > 254
        || message.length < 10 || message.length > 5000) {
      return res.status(400).json({ message: 'Geçerli ad, e-posta ve 10-5000 karakterlik mesaj gereklidir.' });
    }

    const { rows } = await pool.query(
      `INSERT INTO contact_messages (name, email, message)
       VALUES ($1,$2,$3) RETURNING *`,
      [name, email, message]
    );
    const contact = rows[0];

    const settingsResult = await pool.query("SELECT value FROM app_config WHERE key='settings'");
    const settings = settingsResult.rows[0]?.value || {};
    const recipient = settings.companyEmail || process.env.ADMIN_EMAIL || 'admin@koleksiyon.me';
    const html = `
      <div style="font-family:sans-serif">
        <h3>Yeni İletişim Formu Mesajı</h3>
        <p><b>Ad:</b> ${escapeHtml(name)}</p>
        <p><b>E-posta:</b> ${escapeHtml(email)}</p>
        <p><b>Mesaj:</b></p>
        <p>${escapeHtml(message).replace(/\n/g, '<br>')}</p>
      </div>`;

    try {
      await sendMail(recipient, `İletişim Formu: ${name}`, html);
      await pool.query(
        `UPDATE contact_messages SET email_status='sent', email_error=NULL, updated_at=NOW() WHERE id=$1`,
        [contact.id]
      );
    } catch (mailError) {
      console.error('[contact] mail gönderilemedi:', mailError.message);
      await pool.query(
        `UPDATE contact_messages SET email_status='failed', email_error=$2, updated_at=NOW() WHERE id=$1`,
        [contact.id, String(mailError.message || 'SMTP hatası').slice(0, 500)]
      );
    }

    res.status(201).json({ message: 'Mesajınız kaydedildi. En kısa sürede size dönüş yapacağız.' });
  } catch (err) {
    console.error('Contact POST error:', err.message);
    res.status(500).json({ message: 'Mesaj kaydedilemedi. Lütfen tekrar deneyin.' });
  }
});

router.use('/admin', authenticate, requireAdmin);

router.get('/admin', async (req, res) => {
  try {
    const status = String(req.query.status || '');
    const params = [];
    const where = ALLOWED_STATUSES.has(status) ? 'WHERE status=$1' : '';
    if (where) params.push(status);
    const { rows } = await pool.query(
      `SELECT * FROM contact_messages ${where} ORDER BY created_at DESC LIMIT 300`,
      params
    );
    res.json(rows.map(mapMessage));
  } catch (err) {
    console.error('Contact admin GET error:', err.message);
    res.status(500).json({ message: 'Mesajlar yüklenemedi.' });
  }
});

router.put('/admin/status/bulk', async (req, res) => {
  const fromStatus = String(req.body.fromStatus || '');
  const status = String(req.body.status || '');
  if (!ALLOWED_STATUSES.has(fromStatus) || !ALLOWED_STATUSES.has(status)) {
    return res.status(400).json({ message: 'Geçersiz mesaj durumu.' });
  }
  const { rowCount } = await pool.query(
    `UPDATE contact_messages SET status=$1, updated_at=NOW() WHERE status=$2`,
    [status, fromStatus]
  );
  res.json({ updated: rowCount, message: `${rowCount} mesaj güncellendi.` });
});

router.put('/admin/:id', async (req, res) => {
  const status = String(req.body.status || '');
  const adminNote = String(req.body.adminNote || '').trim();
  if (!ALLOWED_STATUSES.has(status)) return res.status(400).json({ message: 'Geçersiz mesaj durumu.' });
  if (adminNote.length > 3000) return res.status(400).json({ message: 'Admin notu en fazla 3000 karakter olabilir.' });
  const { rows } = await pool.query(
    `UPDATE contact_messages
     SET status=$1, admin_note=$2, updated_at=NOW()
     WHERE id=$3 RETURNING *`,
    [status, adminNote, req.params.id]
  );
  if (!rows.length) return res.status(404).json({ message: 'Mesaj bulunamadı.' });
  res.json(mapMessage(rows[0]));
});

router.post('/admin/:id/reply', async (req, res) => {
  try {
    const subject = String(req.body.subject || '').trim();
    const reply = String(req.body.reply || '').trim();
    if (subject.length < 3 || subject.length > 160 || reply.length < 10 || reply.length > 5000) {
      return res.status(400).json({ message: 'Konu 3-160, yanıt 10-5000 karakter arasında olmalıdır.' });
    }

    const { rows } = await pool.query('SELECT * FROM contact_messages WHERE id=$1', [req.params.id]);
    if (!rows.length) return res.status(404).json({ message: 'Mesaj bulunamadı.' });
    const contact = rows[0];
    const html = `
      <div style="font-family:Arial,sans-serif;max-width:620px;margin:0 auto;color:#172033;line-height:1.65">
        <h2 style="margin-bottom:8px">${escapeHtml(subject)}</h2>
        <p>Merhaba ${escapeHtml(contact.name)},</p>
        <div>${escapeHtml(reply).replace(/\n/g, '<br>')}</div>
        <hr style="border:0;border-top:1px solid #e5e7eb;margin:28px 0 18px">
        <p style="color:#667085;font-size:13px">Bu yanıt koleksiyon.me iletişim formundaki mesajınız için gönderildi.</p>
      </div>`;

    await sendMail(contact.email, subject, html);
    const updated = await pool.query(
      `UPDATE contact_messages
       SET status='resolved', reply_subject=$1, reply_body=$2, replied_at=NOW(),
           email_status='sent', email_error=NULL, updated_at=NOW()
       WHERE id=$3 RETURNING *`,
      [subject, reply, contact.id]
    );
    res.json({ message: 'Yanıt müşteriye gönderildi.', item: mapMessage(updated.rows[0]) });
  } catch (err) {
    console.error('Contact reply error:', err.message);
    res.status(502).json({ message: 'Yanıt e-postası gönderilemedi. SMTP ayarlarını kontrol edin.' });
  }
});

router.delete('/admin/:id', async (req, res) => {
  const { rowCount } = await pool.query('DELETE FROM contact_messages WHERE id=$1', [req.params.id]);
  if (!rowCount) return res.status(404).json({ message: 'Mesaj bulunamadı.' });
  res.json({ message: 'Mesaj silindi.' });
});

module.exports = router;
