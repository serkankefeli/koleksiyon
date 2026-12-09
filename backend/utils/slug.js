// URL adresi (slug) üretimi: ürün ve kategoriler için.
// Adres kayıt oluşturulurken bir kez üretilir; ad değişse de korunur ki
// paylaşılmış bağlantılar ve arama motoru kayıtları bozulmasın.

const SLUG_TABLES = new Set(['categories', 'products']);

function slugify(value, maxLength = 80) {
  return String(value || '')
    .trim()
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLength)
    .replace(/-+$/g, '');
}

// Tabloda kullanılmayan bir adres döner: "tablo", doluysa "tablo-2", "tablo-3"...
async function uniqueSlug(db, table, value, fallback) {
  if (!SLUG_TABLES.has(table)) throw new Error(`Desteklenmeyen tablo: ${table}`);
  const base = slugify(value) || fallback;
  for (let n = 1; n <= 50; n++) {
    const candidate = n === 1 ? base : `${base}-${n}`;
    const sql = table === 'categories'
      ? 'SELECT 1 FROM categories WHERE slug=$1 OR $1 = ANY(legacy_slugs)'
      : `SELECT 1 FROM ${table} WHERE slug=$1`;
    const { rowCount } = await db.query(sql, [candidate]);
    if (!rowCount) return candidate;
  }
  return `${base}-${Date.now()}`;
}

module.exports = { slugify, uniqueSlug };
