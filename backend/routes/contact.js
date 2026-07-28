const express = require('express');
const router = express.Router();
const pool = require('../db');
const { sendMail } = require('../utils/mailer');

// POST /api/contact — herkese açık iletişim formu
router.post('/', async (req, res) => {
  try {
    const { name, email, message } = req.body;
    if (!name || !email || !message)
      return res.status(400).json({ message: 'Ad, e-posta ve mesaj zorunludur.' });

    const { rows } = await pool.query("SELECT value FROM app_config WHERE key='settings'");
    const settings = rows[0]?.value || {};
    const recipient = settings.companyEmail || process.env.ADMIN_EMAIL || 'admin@koleksiyon.me';

    const html = `
      <div style="font-family:sans-serif">
        <h3>Yeni İletişim Formu Mesajı</h3>
        <p><b>Ad:</b> ${name}</p>
        <p><b>E-posta:</b> ${email}</p>
        <p><b>Mesaj:</b></p>
        <p>${message.replace(/\n/g, '<br>')}</p>
      </div>`;

    await sendMail(recipient, `İletişim Formu: ${name}`, html).catch(err => {
      console.error('[contact] mail gönderilemedi:', err.message);
    });

    res.json({ message: 'Mesajınız alındı, en kısa sürede size dönüş yapacağız.' });
  } catch (err) {
    console.error('Contact POST error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

module.exports = router;
