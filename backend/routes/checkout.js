const express = require('express');
const router = express.Router();
const { randomUUID } = require('crypto');
const pool = require('../db');
const { authenticate, requireAdmin } = require('../middleware/auth');
const { sendOrderConfirmationEmail } = require('../utils/mailer');
const { sendOrderPlacedSms } = require('../utils/netgsm');
const { canCustomerUseCoupon, hasCustomerReachedCouponLimit } = require('../services/couponAccess');
const { completeOrderPayment, releaseOrderReservation } = require('../services/orderPayment');
const { getPaymentSession, savePaymentSession } = require('../services/paymentSession');
const escapeHtml = require('../utils/escapeHtml');
const { validateCheckoutPayload, validateCartItems } = require('../utils/checkoutValidation');
const { calculateShippingFee, getShippingSettings } = require('../services/shippingFee');

// ─── Yardımcılar ────────────────────────────────────────────────────────────────
async function addLog(entry) {
  try {
    const { type, ...rest } = entry;
    await pool.query(
      'INSERT INTO payment_logs (type, data) VALUES ($1,$2::jsonb)',
      [type || 'unknown', JSON.stringify(rest)]
    );
  } catch (err) {
    console.error('[addLog] error:', err.message);
  }
}

async function getIyzicoConfig() {
  let settings = {};
  try {
    const { rows } = await pool.query("SELECT value FROM app_config WHERE key='settings'");
    settings = rows[0]?.value || {};
  } catch {}
  const apiKey = process.env.IYZICO_API_KEY || settings.iyzicoApiKey || '';
  const secretKey = process.env.IYZICO_SECRET_KEY || settings.iyzicoSecretKey || '';
  const mode = process.env.IYZICO_MODE || settings.iyzicoMode || 'sandbox';
  const baseUrl = process.env.IYZICO_BASE_URL || (mode === 'production' ? 'https://api.iyzipay.com' : 'https://sandbox-api.iyzipay.com');
  const siteUrl = process.env.SITE_URL || settings.siteUrl || 'https://koleksiyon.me';
  return { apiKey, secretKey, baseUrl, siteUrl };
}

function formatPhone(p) {
  if (!p) return '+905000000000';
  const digits = p.replace(/\D/g, '');
  if (digits.startsWith('90') && digits.length === 12) return '+' + digits;
  if (digits.startsWith('0') && digits.length === 11) return '+9' + digits;
  if (digits.length === 10) return '+90' + digits;
  return '+905000000000';
}

function variantLabel(attributeValues) {
  if (!attributeValues) return '';
  return Object.values(attributeValues).filter(Boolean).join(' / ');
}

// Hızlı erişim cache'i. Asıl oturum veritabanında tutulur; restart sonrası DB'den yüklenir.
const paymentForms = new Map();

function cachePaymentForm(token, form, expiresAt) {
  const expiresAtMs = new Date(expiresAt).getTime();
  if (!Number.isFinite(expiresAtMs) || expiresAtMs <= Date.now()) return;

  paymentForms.set(token, { ...form, expiresAt: expiresAtMs });
  const timeoutMs = Math.min(expiresAtMs - Date.now(), 2_147_483_647);
  setTimeout(() => {
    if (paymentForms.get(token)?.expiresAt === expiresAtMs) paymentForms.delete(token);
  }, timeoutMs);
}

function getCachedPaymentForm(token) {
  const form = paymentForms.get(token);
  if (!form) return null;
  if (form.expiresAt <= Date.now()) {
    paymentForms.delete(token);
    return null;
  }
  return form;
}

async function sendPaidOrderNotifications(order) {
  const { rows: itemRows } = await pool.query('SELECT * FROM order_items WHERE order_id=$1', [order.id]);
  sendOrderConfirmationEmail(order, itemRows).catch(() => {});
  sendOrderPlacedSms(order).catch(() => {});
}

// ─── POST /api/checkout/shipping-quote — sepet için kargo ücretini önceden hesapla ─
// Sipariş oluşturmaz, stok ayırmaz. Ödeme sırasında aynı hesap tekrar yapılır.
router.post('/shipping-quote', async (req, res) => {
  const validation = validateCartItems(req.body?.items);
  if (validation.error) return res.status(400).json({ message: validation.error });
  try {
    const ids = validation.value.map(item => item.variantId);
    const { rows } = await pool.query(
      `SELECT pv.id, pv.price, p.shipping_extra_fee
       FROM product_variants pv JOIN products p ON p.id = pv.product_id
       WHERE pv.id = ANY($1::text[]) AND pv.active = true AND p.active = true`,
      [ids]
    );
    const byId = new Map(rows.map(row => [row.id, row]));
    let subtotal = 0;
    const items = [];
    for (const item of validation.value) {
      const row = byId.get(item.variantId);
      if (!row) continue;
      subtotal += Number(row.price) * item.qty;
      items.push({ shippingExtraFee: Number(row.shipping_extra_fee || 0), qty: item.qty });
    }
    const settings = await getShippingSettings(pool);
    const quote = calculateShippingFee({ subtotal, settings, items });
    const threshold = Number(settings.freeShippingThreshold);
    res.json({
      ...quote,
      subtotal: Math.round(subtotal * 100) / 100,
      freeShippingThreshold: Number.isFinite(threshold) && threshold > 0 ? threshold : null,
    });
  } catch (err) {
    console.error('Shipping quote error:', err.message);
    res.status(500).json({ message: 'Kargo ücreti hesaplanamadı.' });
  }
});

// ─── POST /api/checkout — sepeti sipariş+ödeme başlatmaya çevir ────────────────
router.post('/', async (req, res) => {
  const validation = validateCheckoutPayload(req.body);
  if (validation.error) return res.status(400).json({ message: validation.error });
  const { items, customer, shipping, note, couponCode } = validation.value;

  const customerId = req.user?.role === 'customer' ? req.user.id : null;

  const client = await pool.connect();
  let order, orderItems = [];
  try {
    await client.query('BEGIN');

    let subtotal = 0;
    orderItems = [];
    for (const item of items) {
      const { rows } = await client.query(
        'SELECT pv.*, p.name AS product_name, p.shipping_extra_fee FROM product_variants pv JOIN products p ON p.id=pv.product_id WHERE pv.id=$1 FOR UPDATE',
        [item.variantId]
      );
      const variant = rows[0];
      const qty = parseInt(item.qty, 10) || 1;
      if (!variant || !variant.active) throw Object.assign(new Error('Ürün bulunamadı.'), { status: 404 });
      if (variant.stock < qty) throw Object.assign(new Error(`"${variant.product_name}" için yeterli stok yok.`), { status: 409 });

      const unitPrice = Number(variant.price);
      const lineTotal = unitPrice * qty;
      subtotal += lineTotal;
      orderItems.push({
        variantId: variant.id, productName: variant.product_name,
        variantLabel: variantLabel(variant.attribute_values), sku: variant.sku,
        unitPrice, quantity: qty, lineTotal,
        shippingExtraFee: Number(variant.shipping_extra_fee || 0),
      });

      await client.query('UPDATE product_variants SET stock = stock - $1 WHERE id=$2', [qty, variant.id]);
    }

    // ─ Kupon: aynı transaction içinde kilitle, doğrula, used_count'u artır ─
    let discountAmount = 0, appliedCouponCode = null, appliedCouponId = null;
    if (couponCode) {
      const normalized = String(couponCode).trim().toUpperCase();
      const { rows: couponRows } = await client.query('SELECT * FROM coupons WHERE code=$1 FOR UPDATE', [normalized]);
      const coupon = couponRows[0];
      const now = new Date();
      const assignedToCustomer = await canCustomerUseCoupon(client, coupon, customerId);
      const customerLimitReached = await hasCustomerReachedCouponLimit(client, coupon, customerId);
      const invalid = !coupon || !coupon.active
        || !assignedToCustomer
        || customerLimitReached
        || (coupon.starts_at && coupon.starts_at > now)
        || (coupon.expires_at && coupon.expires_at <= now)
        || (coupon.max_uses != null && coupon.used_count >= coupon.max_uses)
        || subtotal < Number(coupon.min_subtotal);
      if (invalid) throw Object.assign(new Error('Kupon kodu geçersiz veya artık kullanılamıyor.'), { status: 409, couponInvalid: true });

      discountAmount = coupon.type === 'percentage'
        ? Math.min(Math.round(subtotal * (Number(coupon.value) / 100) * 100) / 100, subtotal)
        : Math.min(Number(coupon.value), subtotal);

      const { rowCount } = await client.query(
        `UPDATE coupons SET used_count = used_count + 1 WHERE id=$1 AND (max_uses IS NULL OR used_count < max_uses)`,
        [coupon.id]
      );
      if (!rowCount) throw Object.assign(new Error('Kupon kodu artık geçerli değil.'), { status: 409, couponInvalid: true });
      appliedCouponCode = normalized;
      appliedCouponId = coupon.id;
    }

    const { shippingFee } = calculateShippingFee({
      subtotal,
      settings: await getShippingSettings(client),
      items: orderItems.map(oi => ({ shippingExtraFee: oi.shippingExtraFee, qty: oi.quantity })),
    });
    const total = subtotal - discountAmount + shippingFee;

    const { rows: numRows } = await client.query("SELECT 'KLK-' || nextval('order_number_seq') AS order_number");
    const orderNumber = numRows[0].order_number;

    const { rows: orderRows } = await client.query(
      `INSERT INTO orders
         (order_number, customer_id, customer_name, customer_email, customer_phone,
          shipping_address, shipping_city, shipping_district,
          subtotal, shipping_fee, discount_amount, coupon_code, total, note)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING *`,
      [orderNumber, customerId, customer.name, customer.email.toLowerCase(), customer.phone,
       shipping.address, shipping.city, shipping.district || '',
       subtotal, shippingFee, discountAmount, appliedCouponCode, total, note || '']
    );
    order = orderRows[0];

    if (appliedCouponId && customerId) {
      await client.query(
        `INSERT INTO coupon_usages (coupon_id, customer_id, order_id)
         VALUES ($1,$2,$3)`,
        [appliedCouponId, customerId, order.id]
      );
    }

    for (const oi of orderItems) {
      await client.query(
        `INSERT INTO order_items (order_id, variant_id, product_name, variant_label, sku, unit_price, quantity, line_total)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [order.id, oi.variantId, oi.productName, oi.variantLabel, oi.sku, oi.unitPrice, oi.quantity, oi.lineTotal]
      );
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Checkout create-order error:', err.message);
    return res.status(err.status || 500).json({
      message: err.status ? err.message : 'Sunucu hatası.',
      ...(err.couponInvalid ? { couponInvalid: true } : {}),
    });
  } finally {
    client.release();
  }

  // Sipariş+stok başarıyla kaydedildi — şimdi iyzico ödeme formunu başlat
  const { apiKey, secretKey, baseUrl, siteUrl } = await getIyzicoConfig();

  if (!apiKey || !secretKey) {
    await addLog({ type: 'demo_checkout', orderNumber: order.order_number, orderId: order.id });
    if (process.env.NODE_ENV === 'production') {
      await releaseOrderReservation(order.id, 'failed');
      return res.status(503).json({ message: 'Ödeme sistemi yapılandırılmamış. Lütfen daha sonra tekrar deneyin.' });
    }
    const demoPayment = await completeOrderPayment(order.id, `DEMO-${order.order_number}`);
    if (demoPayment.changed) await sendPaidOrderNotifications(demoPayment.order);
    return res.json({ mode: 'demo', orderNumber: order.order_number, total: Number(order.total) });
  }

  let Iyzipay;
  try { Iyzipay = require('iyzipay'); } catch {
    await releaseOrderReservation(order.id, 'failed');
    return res.status(503).json({ message: 'Ödeme sistemi şu anda kullanılamıyor.' });
  }

  const iyzipay = new Iyzipay({ apiKey, secretKey, uri: baseUrl });
  const conversationId = randomUUID();
  const fullName = customer.name;

  const request = {
    locale: 'tr', conversationId,
    price: String(order.subtotal), paidPrice: String(order.total),
    currency: 'TRY',
    basketId: order.order_number,
    paymentGroup: 'PRODUCT',
    callbackUrl: `${siteUrl}/api/checkout/iyzico-callback`,
    enabledInstallments: [1, 2, 3],
    buyer: {
      id: customer.email, name: fullName, surname: customer.surname || fullName,
      gsmNumber: formatPhone(customer.phone), email: customer.email,
      identityNumber: customer.identityNumber || '11111111111',
      registrationAddress: shipping.address, ip: req.ip || '85.34.78.112',
      city: shipping.city, country: 'Turkey',
    },
    shippingAddress: {
      contactName: fullName, city: shipping.city, country: 'Turkey', address: shipping.address,
    },
    billingAddress: {
      contactName: fullName, city: shipping.city, country: 'Turkey', address: shipping.address,
    },
    basketItems: orderItems.map(oi => ({
      id: oi.variantId, name: `${oi.productName} ${oi.variantLabel}`.trim(),
      category1: 'Tesbih, Tablo ve Hobi', itemType: 'PHYSICAL', price: String(oi.lineTotal),
    })),
  };

  iyzipay.checkoutFormInitialize.create(request, async (err, result) => {
    await addLog({
      type: 'checkout_init', conversationId, orderNumber: order.order_number,
      status: result?.status, errorMessage: result?.errorMessage, err: err?.message,
    });

    if (err || result?.status !== 'success') {
      console.error('[iyzico] checkout init failed:', result?.errorMessage, err);
      await releaseOrderReservation(order.id, 'failed');
      return res.status(502).json({ message: 'Ödeme başlatılamadı, lütfen tekrar deneyin.' });
    }

    try {
      const saved = await savePaymentSession({
        orderId: order.id,
        token: result.token,
        html: result.checkoutFormContent,
      });
      cachePaymentForm(result.token, {
        html: result.checkoutFormContent,
        orderId: order.id,
        orderNumber: saved.order_number,
        total: saved.total,
        buyerEmail: saved.customer_email,
      }, saved.payment_form_expires_at);
    } catch (sessionErr) {
      console.error('[iyzico] payment session persist failed:', sessionErr.message);
      await releaseOrderReservation(order.id, 'failed');
      return res.status(500).json({ message: 'Ödeme oturumu kaydedilemedi, lütfen tekrar deneyin.' });
    }

    res.json({
      token: result.token,
      orderNumber: order.order_number,
      paymentPageUrl: `/api/checkout/payment-page?token=${encodeURIComponent(result.token)}`,
    });
  });
});

// ─── GET /api/checkout/payment-page — iyzico formunu render eder ──────────────
router.get('/payment-page', async (req, res) => {
  res.removeHeader('Content-Security-Policy');
  res.removeHeader('X-Frame-Options');

  const { token } = req.query;
  if (typeof token !== 'string' || !token || token.length > 1024) {
    return res.status(400).send('<h3>Geçersiz ödeme tokenı.</h3>');
  }

  let form = getCachedPaymentForm(token);
  if (!form) {
    try {
      const stored = await getPaymentSession(token);
      if (stored) {
        form = {
          html: stored.payment_form_html,
          orderId: stored.order_id,
          orderNumber: stored.order_number,
          total: stored.total,
          buyerEmail: stored.customer_email,
        };
        cachePaymentForm(token, form, stored.payment_form_expires_at);
      }
    } catch (err) {
      console.error('Payment page session load error:', err.message);
      return res.status(500).send('<h3>Ödeme oturumu yüklenemedi.</h3>');
    }
  }
  if (!form) return res.status(404).send(`
    <html><body style="font-family:sans-serif;text-align:center;padding:60px">
      <h2>⏰ Ödeme oturumu sona erdi</h2>
      <p style="color:#64748b;margin:16px 0">Lütfen sepetinize dönüp tekrar deneyin.</p>
      <a href="/cart" style="color:#1D4ED8">← Sepete dön</a>
    </body></html>`);

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.send(`<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>koleksiyon.me – Güvenli Ödeme</title>
  <style>
    *{margin:0;padding:0;box-sizing:border-box}
    body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:#f8fafc;min-height:100vh}
    .header{background:#7c2d12;color:#fff;padding:0 32px;height:60px;display:flex;align-items:center;justify-content:space-between}
    .header h1{font-size:20px;font-weight:800}
    .badge{background:rgba(255,255,255,.15);padding:4px 12px;border-radius:20px;font-size:12px}
    .container{max-width:520px;margin:32px auto;padding:0 16px}
    .info{background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:16px 20px;margin-bottom:20px;display:flex;justify-content:space-between;align-items:center}
    .info-plan{font-weight:700;color:#1e293b}
    .info-price{font-size:22px;font-weight:800;color:#7c2d12}
    .security{display:flex;gap:16px;justify-content:center;margin-top:16px;font-size:12px;color:#64748b}
  </style>
</head>
<body>
  <div class="header"><h1>koleksiyon.me</h1><span class="badge">🔒 Güvenli Ödeme</span></div>
  <div class="container">
    <div class="info">
      <div>
        <div style="font-size:12px;color:#64748b;margin-bottom:2px">Sipariş No</div>
        <div class="info-plan">${escapeHtml(form.orderNumber)}</div>
        <div style="font-size:12px;color:#64748b">${escapeHtml(form.buyerEmail)}</div>
      </div>
      <div class="info-price">₺${Number(form.total).toLocaleString('tr-TR')}</div>
    </div>
    ${form.html}
    <div class="security">
      <span>🔒 SSL Şifreli</span><span>✓ 3D Secure</span><span>🛡️ iyzico Güvencesi</span>
    </div>
  </div>
</body>
</html>`);
});

// ─── POST /api/checkout/iyzico-callback ───────────────────────────────────────
router.post('/iyzico-callback', async (req, res) => {
  const token = req.body?.token || req.query?.token;
  const redirect = (url) => res.send(
    `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body>` +
    `<script>try{window.top.location.href='${url}';}catch(e){window.location.href='${url}';}</script>` +
    `</body></html>`
  );

  await addLog({ type: 'callback_received', token: token ? token.substring(0, 20) + '...' : 'MISSING', ip: req.ip });
  if (!token) return redirect('/checkout?error=no_token');

  const { apiKey, secretKey, baseUrl } = await getIyzicoConfig();
  if (!apiKey || !secretKey) return redirect('/checkout?error=config_missing');

  let Iyzipay;
  try { Iyzipay = require('iyzipay'); } catch { return redirect('/checkout?error=iyzipay_missing'); }

  const iyzipay = new Iyzipay({ apiKey, secretKey, uri: baseUrl });

  iyzipay.checkoutForm.retrieve({ locale: 'tr', token }, async (err, result) => {
    await addLog({
      type: 'callback_result', token: token.substring(0, 20) + '...',
      status: result?.status, paymentStatus: result?.paymentStatus,
      paymentId: result?.paymentId, errorMessage: result?.errorMessage, err: err?.message,
    });

    const { rows } = await pool.query('SELECT * FROM orders WHERE iyzico_token=$1', [token]);
    const order = rows[0];
    if (!order) return redirect('/checkout?error=order_not_found');

    // Ağ/SDK hatası ödeme sonucu değildir; siparişi pending bırakıp iyzico'nun tekrarını bekle.
    if (err || !result) {
      return redirect(`/checkout?error=verification_pending&order=${order.order_number}`);
    }

    if (result.status !== 'success' || result.paymentStatus !== 'SUCCESS') {
      paymentForms.delete(token);
      await releaseOrderReservation(order.id, 'failed');
      return redirect(`/checkout?error=payment_failed&order=${order.order_number}`);
    }

    const completed = await completeOrderPayment(order.id, result.paymentId);
    if (completed.reason === 'reservation_released') {
      paymentForms.delete(token);
      return redirect(`/checkout?error=manual_review&order=${order.order_number}`);
    }
    paymentForms.delete(token);
    if (completed.changed) await sendPaidOrderNotifications(completed.order);

    return redirect(`/order-confirmation?order=${order.order_number}&email=${encodeURIComponent(order.customer_email)}`);
  });
});

// ─── POST /api/checkout/verify/:token — admin manuel doğrulama ────────────────
router.post('/verify/:token', authenticate, requireAdmin, async (req, res) => {
  const { token } = req.params;
  const { apiKey, secretKey, baseUrl } = await getIyzicoConfig();
  if (!apiKey || !secretKey)
    return res.status(500).json({ message: 'İyzico API key eksik. Ayarlar bölümünden ekleyin.' });

  let Iyzipay;
  try { Iyzipay = require('iyzipay'); } catch {
    return res.status(500).json({ message: 'iyzipay paketi yüklü değil.' });
  }

  const iyzipay = new Iyzipay({ apiKey, secretKey, uri: baseUrl });

  iyzipay.checkoutForm.retrieve({ locale: 'tr', token }, async (err, result) => {
    await addLog({
      type: 'admin_verify', token: token.substring(0, 20) + '...',
      status: result?.status, paymentStatus: result?.paymentStatus, by: req.user?.email,
    });

    if (err || !result) return res.status(500).json({ message: 'İyzico bağlantı hatası.', err: err?.message });

    const { rows } = await pool.query('SELECT * FROM orders WHERE iyzico_token=$1', [token]);
    const order = rows[0];
    if (!order) return res.status(404).json({ message: 'Sipariş bulunamadı.' });

    if (result.status !== 'success' || result.paymentStatus !== 'SUCCESS') {
      return res.json({ verified: false, activated: false, paymentStatus: result.paymentStatus, errorMessage: result.errorMessage });
    }

    if (order.payment_status === 'paid') {
      return res.json({ verified: true, activated: false, alreadyActive: true, orderNumber: order.order_number });
    }

    const completed = await completeOrderPayment(order.id, result.paymentId);
    if (!completed.changed) {
      paymentForms.delete(token);
      return res.status(409).json({
        verified: true,
        activated: false,
        requiresManualReview: true,
        message: 'Sipariş rezervasyonu daha önce bırakılmış. Stok kontrolüyle birlikte manuel inceleme gerekli.',
      });
    }
    paymentForms.delete(token);
    await sendPaidOrderNotifications(completed.order);

    res.json({ verified: true, activated: true, orderNumber: order.order_number, paymentId: result.paymentId });
  });
});

// ─── GET /api/checkout/order/:orderNumber — misafir sipariş takibi (e-posta ile doğrula) ──
router.get('/order/:orderNumber', async (req, res) => {
  try {
    const { email } = req.query;
    if (!email) return res.status(400).json({ message: 'E-posta gereklidir.' });

    const { rows } = await pool.query(
      'SELECT * FROM orders WHERE order_number=$1 AND LOWER(customer_email)=LOWER($2)',
      [req.params.orderNumber, email]
    );
    if (!rows.length) return res.status(404).json({ message: 'Sipariş bulunamadı.' });

    const [{ rows: items }, { rows: shipmentEvents }] = await Promise.all([
      pool.query('SELECT * FROM order_items WHERE order_id=$1', [rows[0].id]),
      pool.query('SELECT * FROM shipment_events WHERE order_id=$1 ORDER BY occurred_at DESC, id DESC', [rows[0].id]),
    ]);
    const o = rows[0];
    res.json({
      orderNumber: o.order_number, paymentStatus: o.payment_status, fulfillmentStatus: o.fulfillment_status,
      carrier: o.carrier, trackingNumber: o.tracking_number, trackingUrl: o.tracking_url,
      shipmentStatus: o.shipment_status || 'pending', shippedAt: o.shipped_at, deliveredAt: o.delivered_at,
      customerName: o.customer_name, customerEmail: o.customer_email,
      shippingAddress: o.shipping_address, shippingCity: o.shipping_city, shippingDistrict: o.shipping_district,
      subtotal: Number(o.subtotal), shippingFee: Number(o.shipping_fee), discountAmount: Number(o.discount_amount),
      couponCode: o.coupon_code, total: Number(o.total),
      createdAt: o.created_at, paidAt: o.paid_at,
      items: items.map(i => ({ productName: i.product_name, variantLabel: i.variant_label, sku: i.sku, unitPrice: Number(i.unit_price), quantity: i.quantity, lineTotal: Number(i.line_total) })),
      shipmentEvents: shipmentEvents.map(event => ({
        id: event.id,
        status: event.status,
        description: event.description,
        location: event.location,
        occurredAt: event.occurred_at,
      })),
    });
  } catch (err) {
    console.error('Order lookup error:', err.message);
    res.status(500).json({ message: 'Sunucu hatası.' });
  }
});

module.exports = router;
