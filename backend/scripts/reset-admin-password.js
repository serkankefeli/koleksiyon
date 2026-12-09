const path = require('path');
const readline = require('readline');
const bcrypt = require('bcryptjs');

require('dotenv').config({ path: path.join(__dirname, '../.env') });
require('dotenv').config({ path: path.join(__dirname, '../../.env') });

const pool = require('../db');

function ask(question) {
  const input = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise(resolve => input.question(question, answer => {
    input.close();
    resolve(answer.trim());
  }));
}

async function run() {
  const email = String(process.env.ADMIN_EMAIL || 'admin@koleksiyon.me').trim().toLowerCase();
  const password = String(process.env.ADMIN_RESET_PASSWORD || await ask('Yeni admin parolası (en az 12 karakter): '));

  if (password.length < 12) throw new Error('Yeni parola en az 12 karakter olmalıdır.');
  if (/REPLACE_WITH|CHANGE_ME/i.test(password)) throw new Error('Yer tutucu parola kullanılamaz.');

  const hash = await bcrypt.hash(password, 12);
  const { rows } = await pool.query(
    `UPDATE users
     SET password=$1, token_version=token_version+1, updated_at=NOW()
     WHERE LOWER(email)=LOWER($2) AND role='admin'
     RETURNING email`,
    [hash, email]
  );
  if (!rows.length) throw new Error(`Admin hesabı bulunamadı: ${email}`);
  console.log(`Admin parolası güncellendi: ${rows[0].email}`);
}

run()
  .catch(error => {
    console.error(`Admin parola sıfırlama başarısız: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
