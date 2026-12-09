const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
require('dotenv').config({ path: path.join(__dirname, '../../.env') });

const pool = require('../db');
const { checkReadiness } = require('../services/readiness');

async function run() {
  const result = await checkReadiness();
  console.log(`[preflight] Durum: ${result.ready ? 'HAZIR' : 'HAZIR DEĞİL'}`);
  Object.entries(result.checks).forEach(([name, check]) => {
    console.log(`[preflight] ${check.ok ? 'OK' : 'HATA'} ${name}${check.message ? ` — ${check.message}` : ''}`);
  });
  result.warnings.forEach(warning => console.warn(`[preflight] UYARI — ${warning}`));
  await pool.end();
  process.exitCode = result.ready ? 0 : 1;
}

run().catch(async error => {
  console.error('[preflight] Kontrol tamamlanamadı:', error.message);
  await pool.end().catch(() => {});
  process.exitCode = 1;
});
