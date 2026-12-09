const pool = require('../db');
const { inspectStorageConfig } = require('./mediaStorage');

function inspectRuntimeConfig(env = process.env) {
  const production = env.NODE_ENV === 'production';
  const checks = {
    environment: { ok: true },
    siteUrl: {
      ok: !production || /^https:\/\//i.test(env.SITE_URL || ''),
      message: production && !/^https:\/\//i.test(env.SITE_URL || '') ? 'SITE_URL HTTPS olmalıdır.' : undefined,
    },
    payment: {
      ok: !production || !!(env.IYZICO_API_KEY && env.IYZICO_SECRET_KEY),
      message: production && !(env.IYZICO_API_KEY && env.IYZICO_SECRET_KEY) ? 'Ödeme anahtarları eksik.' : undefined,
    },
  };
  const warnings = [];
  if (!env.SHIPPING_WEBHOOK_SECRET || env.SHIPPING_WEBHOOK_SECRET.length < 32) {
    warnings.push('Kargo webhook anahtarı yapılandırılmadı.');
  }
  const mediaStorage = inspectStorageConfig(env);
  checks.mediaStorage = {
    ok: mediaStorage.ok,
    message: mediaStorage.errors.length ? mediaStorage.errors.join(' ') : undefined,
  };
  warnings.push(...mediaStorage.warnings);
  return { checks, warnings };
}

async function checkReadiness(env = process.env, db = pool) {
  const { checks, warnings } = inspectRuntimeConfig(env);
  try {
    await db.query('SELECT 1');
    const { rows } = await db.query(
      `SELECT
         to_regclass('public.users') IS NOT NULL AS users,
         to_regclass('public.orders') IS NOT NULL AS orders,
         to_regclass('public.admin_audit_logs') IS NOT NULL AS audit_logs`
    );
    checks.database = { ok: true };
    checks.schema = { ok: !!(rows[0]?.users && rows[0]?.orders && rows[0]?.audit_logs) };
  } catch {
    checks.database = { ok: false, message: 'Veritabanına erişilemiyor.' };
    checks.schema = { ok: false, message: 'Şema doğrulanamadı.' };
  }
  return {
    ready: Object.values(checks).every(check => check.ok),
    checks,
    warnings,
  };
}

module.exports = { inspectRuntimeConfig, checkReadiness };
