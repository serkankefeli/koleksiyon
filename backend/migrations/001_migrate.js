/**
 * 001_migrate.js
 * PostgreSQL schema oluştur (idempotent) ve ilk admin hesabını bootstrap et.
 * Sunucu her başladığında (entrypoint.sh) çalışır; IF NOT EXISTS sayesinde güvenli.
 */

try { require('dotenv').config({ path: require('path').join(__dirname, '../.env') }); } catch {}

const { Pool } = require('pg');
const bcrypt = require('bcryptjs');

const pool = new Pool(process.env.DATABASE_URL
  ? { connectionString: process.env.DATABASE_URL }
  : {
      host: process.env.PGHOST,
      port: Number(process.env.PGPORT || 5432),
      database: process.env.PGDATABASE,
      user: process.env.PGUSER,
      password: process.env.PGPASSWORD,
    });

const SCHEMA = `
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Admin (ve ileride opsiyonel müşteri) hesapları
CREATE TABLE IF NOT EXISTS users (
  id            TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  name          TEXT NOT NULL,
  email         TEXT UNIQUE NOT NULL,
  password      TEXT NOT NULL,
  role          TEXT NOT NULL DEFAULT 'admin' CHECK (role IN ('admin','customer')),
  active        BOOLEAN NOT NULL DEFAULT true,
  email_verified_at TIMESTAMPTZ,
  token_version INT NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Kategoriler (self-referencing ağaç, max 3 seviye)
CREATE TABLE IF NOT EXISTS categories (
  id            TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  name          TEXT NOT NULL,
  slug          TEXT UNIQUE NOT NULL,
  parent_id     TEXT REFERENCES categories(id) ON DELETE SET NULL,
  level         INT NOT NULL DEFAULT 1 CHECK (level BETWEEN 1 AND 3),
  icon          TEXT DEFAULT 'fa-folder',
  sort_order    INT NOT NULL DEFAULT 0,
  active        BOOLEAN NOT NULL DEFAULT true,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- Kategorinin önceki adresleri: eski bağlantılar yeni adrese yönlendirilir.
ALTER TABLE categories ADD COLUMN IF NOT EXISTS legacy_slugs TEXT[] NOT NULL DEFAULT '{}';

-- Ürünler = model/parent (örn. "Yağlıboya Manzara Tablosu")
CREATE TABLE IF NOT EXISTS products (
  id            TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  category_id   TEXT REFERENCES categories(id) ON DELETE SET NULL,
  name          TEXT NOT NULL,
  slug          TEXT UNIQUE NOT NULL,
  description   TEXT DEFAULT '',
  attributes    JSONB NOT NULL DEFAULT '[]',
  featured      BOOLEAN NOT NULL DEFAULT false,
  is_new        BOOLEAN NOT NULL DEFAULT false,
  active        BOOLEAN NOT NULL DEFAULT true,
  sort_order    INT NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- Ürünün önceki adresleri: eski bağlantılar yeni adrese yönlendirilir.
ALTER TABLE products ADD COLUMN IF NOT EXISTS legacy_slugs TEXT[] NOT NULL DEFAULT '{}';
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);
CREATE INDEX IF NOT EXISTS idx_products_active   ON products(active);

-- Varyantlar = gerçek satılabilir SKU
CREATE TABLE IF NOT EXISTS product_variants (
  id               TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  product_id       TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  sku              TEXT UNIQUE NOT NULL,
  attribute_values JSONB NOT NULL DEFAULT '{}',
  price            NUMERIC(12,2) NOT NULL,
  compare_at_price NUMERIC(12,2),
  stock            INT NOT NULL DEFAULT 0,
  sort_order       INT NOT NULL DEFAULT 0,
  active           BOOLEAN NOT NULL DEFAULT true,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_variants_product ON product_variants(product_id);
CREATE INDEX IF NOT EXISTS idx_variants_attrs   ON product_variants USING GIN (attribute_values);

-- Görseller: ürün geneli veya tek bir varyanta özel
CREATE TABLE IF NOT EXISTS product_images (
  id            SERIAL PRIMARY KEY,
  product_id    TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  variant_id    TEXT REFERENCES product_variants(id) ON DELETE CASCADE,
  url           TEXT NOT NULL,
  media_type    TEXT NOT NULL DEFAULT 'image' CHECK (media_type IN ('image','video')),
  sort_order    INT NOT NULL DEFAULT 0,
  is_primary    BOOLEAN NOT NULL DEFAULT false,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_images_product ON product_images(product_id);
CREATE INDEX IF NOT EXISTS idx_images_variant ON product_images(variant_id);
ALTER TABLE product_images
  ADD COLUMN IF NOT EXISTS media_type TEXT NOT NULL DEFAULT 'image'
  CHECK (media_type IN ('image','video'));

CREATE SEQUENCE IF NOT EXISTS order_number_seq START 1000;

-- Siparişler = normalize edilmiş başlık (misafir checkout: customer_id her zaman NULL)
CREATE TABLE IF NOT EXISTS orders (
  id                       TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  order_number             TEXT UNIQUE NOT NULL,
  customer_id              TEXT REFERENCES users(id) ON DELETE SET NULL,
  customer_name            TEXT NOT NULL,
  customer_email           TEXT NOT NULL,
  customer_phone           TEXT NOT NULL,
  shipping_address         TEXT NOT NULL,
  shipping_city            TEXT NOT NULL,
  shipping_district        TEXT DEFAULT '',
  billing_same_as_shipping BOOLEAN NOT NULL DEFAULT true,
  billing_address          TEXT,
  subtotal                 NUMERIC(12,2) NOT NULL,
  shipping_fee             NUMERIC(12,2) NOT NULL DEFAULT 0,
  discount_amount          NUMERIC(12,2) NOT NULL DEFAULT 0,
  total                    NUMERIC(12,2) NOT NULL,
  currency                 TEXT NOT NULL DEFAULT 'TRY',
  payment_status           TEXT NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending','paid','failed','expired','refunded')),
  fulfillment_status       TEXT NOT NULL DEFAULT 'processing' CHECK (fulfillment_status IN ('processing','shipped','delivered','cancelled')),
  iyzico_token             TEXT,
  iyzico_payment_id        TEXT,
  note                     TEXT DEFAULT '',
  created_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  paid_at                  TIMESTAMPTZ,
  cancelled_at             TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(payment_status);
CREATE INDEX IF NOT EXISTS idx_orders_email  ON orders(customer_email);

-- Sipariş kalemleri (fiyat/isim/SKU snapshot — ürün sonradan değişse de geçmiş doğru kalır)
CREATE TABLE IF NOT EXISTS order_items (
  id            SERIAL PRIMARY KEY,
  order_id      TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  variant_id    TEXT REFERENCES product_variants(id) ON DELETE SET NULL,
  product_name  TEXT NOT NULL,
  variant_label TEXT NOT NULL DEFAULT '',
  sku           TEXT NOT NULL,
  unit_price    NUMERIC(12,2) NOT NULL,
  quantity      INT NOT NULL DEFAULT 1,
  line_total    NUMERIC(12,2) NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);

-- Ödeme audit log (iyzico callback/verify izi)
CREATE TABLE IF NOT EXISTS payment_logs (
  id        TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  type      TEXT,
  data      JSONB DEFAULT '{}',
  logged_at TIMESTAMPTZ DEFAULT NOW()
);

-- Site ayarları (iyzico anahtarları, kargo ücreti, bakım modu, SMTP)
CREATE TABLE IF NOT EXISTS app_config (
  key        TEXT PRIMARY KEY,
  value      JSONB NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Müşteri adres defteri
CREATE TABLE IF NOT EXISTS customer_addresses (
  id             TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  customer_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  label          TEXT NOT NULL DEFAULT 'Ev',
  recipient_name TEXT NOT NULL,
  phone          TEXT NOT NULL,
  address        TEXT NOT NULL,
  city           TEXT NOT NULL,
  district       TEXT DEFAULT '',
  is_default     BOOLEAN NOT NULL DEFAULT false,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_addresses_customer ON customer_addresses(customer_id);

-- Favoriler / istek listesi
CREATE TABLE IF NOT EXISTS wishlist_items (
  id          SERIAL PRIMARY KEY,
  customer_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id  TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (customer_id, product_id)
);
CREATE INDEX IF NOT EXISTS idx_wishlist_customer ON wishlist_items(customer_id);

-- Ürün yorumları/puanlama (satın alma zorunlu değil, varsa verified_purchase işaretlenir)
CREATE TABLE IF NOT EXISTS product_reviews (
  id                TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  product_id        TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  customer_id       TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  order_id          TEXT REFERENCES orders(id) ON DELETE SET NULL,
  rating            INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment           TEXT DEFAULT '',
  verified_purchase BOOLEAN NOT NULL DEFAULT false,
  status            TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  moderation_note   TEXT DEFAULT '',
  moderated_by      TEXT REFERENCES users(id) ON DELETE SET NULL,
  moderated_at      TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (product_id, customer_id)
);
CREATE INDEX IF NOT EXISTS idx_reviews_product ON product_reviews(product_id);

-- Eski yorumlar mevcut yayını bozmamak için ilk geçişte onaylanmış kabul edilir
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name='product_reviews' AND column_name='status'
  ) THEN
    ALTER TABLE product_reviews
      ADD COLUMN status TEXT NOT NULL DEFAULT 'pending'
      CHECK (status IN ('pending','approved','rejected'));
    ALTER TABLE product_reviews ADD COLUMN moderation_note TEXT DEFAULT '';
    ALTER TABLE product_reviews ADD COLUMN moderated_by TEXT REFERENCES users(id) ON DELETE SET NULL;
    ALTER TABLE product_reviews ADD COLUMN moderated_at TIMESTAMPTZ;
    UPDATE product_reviews SET status='approved', moderated_at=created_at;
  END IF;
END $$;
ALTER TABLE product_reviews ADD COLUMN IF NOT EXISTS moderation_note TEXT DEFAULT '';
ALTER TABLE product_reviews ADD COLUMN IF NOT EXISTS moderated_by TEXT REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE product_reviews ADD COLUMN IF NOT EXISTS moderated_at TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS idx_reviews_moderation ON product_reviews(status, created_at DESC);

-- İndirim kuponları
CREATE TABLE IF NOT EXISTS coupons (
  id           TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  code         TEXT UNIQUE NOT NULL,
  type         TEXT NOT NULL CHECK (type IN ('percentage','fixed')),
  value        NUMERIC(12,2) NOT NULL CHECK (value > 0),
  min_subtotal NUMERIC(12,2) NOT NULL DEFAULT 0,
  max_uses     INT,
  used_count   INT NOT NULL DEFAULT 0,
  active       BOOLEAN NOT NULL DEFAULT true,
  starts_at    TIMESTAMPTZ,
  expires_at   TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_coupons_code ON coupons(code);

ALTER TABLE coupons ADD COLUMN IF NOT EXISTS scope TEXT NOT NULL DEFAULT 'public';
ALTER TABLE coupons ADD COLUMN IF NOT EXISTS per_customer_limit INT;

CREATE TABLE IF NOT EXISTS coupon_assignments (
  coupon_id  TEXT NOT NULL REFERENCES coupons(id) ON DELETE CASCADE,
  customer_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (coupon_id, customer_id)
);
CREATE INDEX IF NOT EXISTS idx_coupon_assignments_customer ON coupon_assignments(customer_id);

CREATE TABLE IF NOT EXISTS coupon_usages (
  id          BIGSERIAL PRIMARY KEY,
  coupon_id   TEXT NOT NULL REFERENCES coupons(id) ON DELETE CASCADE,
  customer_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  order_id    TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (coupon_id, order_id)
);
CREATE INDEX IF NOT EXISTS idx_coupon_usages_customer ON coupon_usages(coupon_id, customer_id);

-- orders zaten var olduğu için yeni sütun ayrı bir idempotent ALTER olarak eklenir
ALTER TABLE orders ADD COLUMN IF NOT EXISTS coupon_code TEXT;

-- users zaten var olduğu için müşteri telefonu ayrı bir idempotent ALTER olarak eklenir
ALTER TABLE users ADD COLUMN IF NOT EXISTS phone TEXT DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS token_version INT NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS admin_role TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS admin_permissions JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE users ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
UPDATE users SET admin_role='owner' WHERE role='admin' AND (admin_role IS NULL OR admin_role NOT IN ('owner','admin','editor','support'));
UPDATE users SET admin_role=NULL WHERE role='customer';
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname='users_admin_role_check'
  ) THEN
    ALTER TABLE users ADD CONSTRAINT users_admin_role_check
      CHECK (role='customer' OR admin_role IN ('owner','admin','editor','support'));
  END IF;
END $$;

-- Mevcut hesaplar doğrulanmış kabul edilir; yalnızca yeni kayıtlar doğrulama akışına girer
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name='users' AND column_name='email_verified_at'
  ) THEN
    ALTER TABLE users ADD COLUMN email_verified_at TIMESTAMPTZ;
    UPDATE users SET email_verified_at = created_at;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS account_tokens (
  id          TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose     TEXT NOT NULL CHECK (purpose IN ('email_verification','password_reset')),
  token_hash  TEXT UNIQUE NOT NULL,
  expires_at  TIMESTAMPTZ NOT NULL,
  used_at     TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_account_tokens_lookup
  ON account_tokens(token_hash, purpose, expires_at)
  WHERE used_at IS NULL;

-- products zaten var olduğu için kampanya bayrağı ayrı bir idempotent ALTER olarak eklenir
ALTER TABLE products ADD COLUMN IF NOT EXISTS is_campaign BOOLEAN NOT NULL DEFAULT false;

-- Büyük/ağır ürünler (ör. büyük boy tablolar) için adet başına ek kargo ücreti.
-- Ücretsiz kargo eşiği yalnızca genel kargo ücretini kaldırır; bu ek ücret her zaman uygulanır.
ALTER TABLE products ADD COLUMN IF NOT EXISTS shipping_extra_fee NUMERIC(12,2) NOT NULL DEFAULT 0
  CHECK (shipping_extra_fee >= 0);

-- İade/iptal talepleri
CREATE TABLE IF NOT EXISTS return_requests (
  id           TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  order_id     TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  customer_id  TEXT REFERENCES users(id) ON DELETE SET NULL,
  reason       TEXT NOT NULL,
  status       TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','completed')),
  admin_note   TEXT DEFAULT '',
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_return_requests_order ON return_requests(order_id);

-- Stok bildirimi bekleme listesi ("tekrar stoğa girince haber ver")
CREATE TABLE IF NOT EXISTS stock_notifications (
  id          SERIAL PRIMARY KEY,
  variant_id  TEXT NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE,
  email       TEXT NOT NULL,
  notified    BOOLEAN NOT NULL DEFAULT false,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (variant_id, email)
);
CREATE INDEX IF NOT EXISTS idx_stock_notifications_variant ON stock_notifications(variant_id);

-- Blog yazıları (SEO/içerik pazarlaması)
CREATE TABLE IF NOT EXISTS blog_posts (
  id           TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  title        TEXT NOT NULL,
  slug         TEXT UNIQUE NOT NULL,
  content      TEXT NOT NULL DEFAULT '',
  cover_image  TEXT,
  published    BOOLEAN NOT NULL DEFAULT false,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_blog_posts_published ON blog_posts(published);
ALTER TABLE blog_posts ADD COLUMN IF NOT EXISTS excerpt TEXT NOT NULL DEFAULT '';
ALTER TABLE blog_posts ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'Koleksiyon';
ALTER TABLE blog_posts ADD COLUMN IF NOT EXISTS author_name TEXT NOT NULL DEFAULT 'koleksiyon.me';
ALTER TABLE blog_posts ADD COLUMN IF NOT EXISTS seo_title TEXT NOT NULL DEFAULT '';
ALTER TABLE blog_posts ADD COLUMN IF NOT EXISTS seo_description TEXT NOT NULL DEFAULT '';
ALTER TABLE blog_posts ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS contact_messages (
  id           TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  name         TEXT NOT NULL,
  email        TEXT NOT NULL,
  message      TEXT NOT NULL,
  status       TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','read','resolved')),
  email_status TEXT NOT NULL DEFAULT 'pending' CHECK (email_status IN ('pending','sent','failed')),
  email_error  TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_contact_messages_status ON contact_messages(status, created_at DESC);
ALTER TABLE contact_messages ADD COLUMN IF NOT EXISTS admin_note TEXT NOT NULL DEFAULT '';
ALTER TABLE contact_messages ADD COLUMN IF NOT EXISTS reply_subject TEXT;
ALTER TABLE contact_messages ADD COLUMN IF NOT EXISTS reply_body TEXT;
ALTER TABLE contact_messages ADD COLUMN IF NOT EXISTS replied_at TIMESTAMPTZ;

-- Admin işlem geçmişi: istek gövdesi/seçenek sırları kaydedilmez
CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id            BIGSERIAL PRIMARY KEY,
  request_id    TEXT NOT NULL,
  actor_id      TEXT REFERENCES users(id) ON DELETE SET NULL,
  actor_email   TEXT NOT NULL,
  method        TEXT NOT NULL,
  path          TEXT NOT NULL,
  action        TEXT NOT NULL,
  target_type   TEXT DEFAULT '',
  target_id     TEXT DEFAULT '',
  status_code   INT NOT NULL,
  ip_hash       TEXT DEFAULT '',
  user_agent    TEXT DEFAULT '',
  metadata      JSONB NOT NULL DEFAULT '{}',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_created ON admin_audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_actor ON admin_audit_logs(actor_id, created_at DESC);

CREATE TABLE IF NOT EXISTS app_error_logs (
  id            BIGSERIAL PRIMARY KEY,
  request_id    TEXT,
  method        TEXT DEFAULT '',
  path          TEXT DEFAULT '',
  status_code   INT NOT NULL DEFAULT 500,
  error_name    TEXT DEFAULT '',
  error_message TEXT DEFAULT '',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_app_error_logs_created ON app_error_logs(created_at DESC);

-- orders zaten var olduğu için yeni sütunlar ayrı idempotent ALTER olarak eklenir
ALTER TABLE orders ADD COLUMN IF NOT EXISTS gift_wrap BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS gift_message TEXT DEFAULT '';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS tracking_number TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS carrier TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS shipment_status TEXT NOT NULL DEFAULT 'pending';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS tracking_url TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS shipment_synced_at TIMESTAMPTZ;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS shipped_at TIMESTAMPTZ;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivered_at TIMESTAMPTZ;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS reminder_sent BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS reservation_released_at TIMESTAMPTZ;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_form_html TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_form_expires_at TIMESTAMPTZ;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS refund_status TEXT NOT NULL DEFAULT 'none';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS refund_type TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS refund_amount NUMERIC(12,2);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS refund_reference TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS refund_error TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS refunded_at TIMESTAMPTZ;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS inventory_restocked_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS shipment_events (
  id            BIGSERIAL PRIMARY KEY,
  order_id      TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  status        TEXT NOT NULL,
  description   TEXT DEFAULT '',
  location      TEXT DEFAULT '',
  source        TEXT NOT NULL DEFAULT 'manual',
  external_id   TEXT,
  occurred_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (order_id, source, external_id)
);
CREATE INDEX IF NOT EXISTS idx_shipment_events_order
  ON shipment_events(order_id, occurred_at DESC);
`;

async function bootstrapAdmin(client) {
  const { rows } = await client.query('SELECT COUNT(*) FROM users');
  if (parseInt(rows[0].count, 10) > 0) return;

  const email = process.env.ADMIN_EMAIL || 'admin@koleksiyon.me';
  if (process.env.NODE_ENV === 'production' && !process.env.ADMIN_PASSWORD) {
    throw new Error('ADMIN_PASSWORD üretim ortamında zorunludur.');
  }
  const password = process.env.ADMIN_PASSWORD || 'YerelGelistirme123!';
  const hash = await bcrypt.hash(password, 12);

  await client.query(
    `INSERT INTO users (name, email, password, role, admin_role, active, email_verified_at)
     VALUES ($1,$2,$3,'admin','owner',true,NOW())`,
    ['Admin', email.toLowerCase(), hash]
  );
  console.log(`[migrate] Bootstrap admin oluşturuldu: ${email}`);
}

// Eski sürümün ürettiği "kehribar-tesbihler-1784936016893" gibi sonu zaman damgalı
// kategori ve ürün adreslerini temizler; eski adres legacy_slugs içinde saklanır. Tekrar çalışması güvenlidir.
const SLUG_FIX_TABLES = { categories: { label: 'Kategori', fallback: 'kategori' }, products: { label: 'Ürün', fallback: 'urun' } };

async function fixTimestampedSlugs(client, table) {
  const { label, fallback } = SLUG_FIX_TABLES[table];
  const { rows } = await client.query(
    `SELECT id, slug FROM ${table} WHERE slug ~ '-[0-9]{10,}$' ORDER BY created_at`
  );
  for (const row of rows) {
    const base = row.slug.replace(/-[0-9]{10,}$/, '') || fallback;
    let candidate = base;
    for (let n = 2; ; n++) {
      const { rowCount } = await client.query(
        `SELECT 1 FROM ${table} WHERE id<>$2 AND (slug=$1 OR $1 = ANY(legacy_slugs))`,
        [candidate, row.id]
      );
      if (!rowCount) break;
      candidate = `${base}-${n}`;
    }
    await client.query(
      `UPDATE ${table} SET slug=$1, legacy_slugs = array_append(legacy_slugs, $2) WHERE id=$3`,
      [candidate, row.slug, row.id]
    );
    console.log(`[migrate] ${label} adresi düzeltildi: ${row.slug} → ${candidate}`);
  }
}

async function run() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    console.log('[migrate] Schema oluşturuluyor...');
    await client.query(SCHEMA);
    await fixTimestampedSlugs(client, 'categories');
    await fixTimestampedSlugs(client, 'products');
    await bootstrapAdmin(client);
    await client.query('COMMIT');
    console.log('[migrate] Migration tamamlandı.');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('[migrate] HATA:', err.message);
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
