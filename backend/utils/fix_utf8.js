require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const pool = require('../db');

async function fixUtf8() {
  try {
    console.log('Fixing Turkish UTF-8 characters in Database...');

    // Fix users
    await pool.query(`UPDATE users SET name = 'Ayşe Yılmaz' WHERE email = 'ayse@example.com'`);

    // Fix app_config
    const { rows } = await pool.query(`SELECT value FROM app_config WHERE key='settings'`);
    if (rows[0]) {
      const val = rows[0].value;
      val.companyAddress = 'Örnek Mah. Örnek Cad. No:1 Kadıköy/İstanbul';
      await pool.query(`UPDATE app_config SET value = $1::jsonb WHERE key = 'settings'`, [JSON.stringify(val)]);
    }

    console.log('UTF-8 database fix completed successfully!');
  } catch (err) {
    console.error('Error fixing database UTF-8 characters:', err);
  } finally {
    await pool.end();
  }
}

fixUtf8();
