const express = require('express');
const router = express.Router();
const { authenticate, requireAdmin } = require('../middleware/auth');

const CARRIERS = [
  {
    id: 'yurtici',
    name: 'Yurtiçi Kargo',
    trackingUrlTemplate: 'https://www.yurticikargo.com/tr/online-servisler/kargo-takibi?code={code}'
  },
  {
    id: 'aras',
    name: 'Aras Kargo',
    trackingUrlTemplate: 'https://www.araskargo.com.tr/kargo-takip?code={code}'
  },
  {
    id: 'mng',
    name: 'MNG Kargo',
    trackingUrlTemplate: 'https://www.mngkargo.com.tr/kargotakip?code={code}'
  },
  {
    id: 'surat',
    name: 'Sürat Kargo',
    trackingUrlTemplate: 'https://www.suratkargo.com.tr/KargoTakip/?kargotakipno={code}'
  },
  {
    id: 'ptt',
    name: 'PTT Kargo',
    trackingUrlTemplate: 'https://gonderitakip.ptt.gov.tr/Track/Detail?id={code}'
  }
];

// GET /api/shipping/carriers — Desteklenen kargo firmaları ve takip bağlantıları
router.get('/carriers', (req, res) => {
  res.json(CARRIERS);
});

// POST /api/shipping/generate-tracking — Admin için otomatik kargo takip no üretici
router.post('/generate-tracking', authenticate, requireAdmin, (req, res) => {
  const { carrierId = 'yurtici', orderNumber = 'KLK' } = req.body;
  const prefix = carrierId.toUpperCase().slice(0, 3);
  const randomDigits = Math.floor(100000000 + Math.random() * 900000000);
  const trackingNumber = `${prefix}-${orderNumber}-${randomDigits}`;
  res.json({ trackingNumber });
});

module.exports = router;
