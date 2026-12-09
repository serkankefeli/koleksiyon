/**
 * Demo katalog verilerini idempotent şekilde oluşturur.
 *
 * Çalıştırma: npm run seed:demo
 *
 * Demo kayıtları demo- / DEMO- önekiyle oluşturulur; mevcut gerçek ürünlere
 * dokunulmaz. Ürün görselleri backend/seed-assets/demo/ klasöründedir
 * (Unsplash Lisansı, kaynakları README.md içinde) ve uploads/products/
 * altına kopyalanır.
 */
const fs = require('fs');
const path = require('path');
try {
  require('dotenv').config({ path: path.join(__dirname, '../.env') });
} catch {}

const pool = require('../db');

// Mağazanın üç ana ürün grubu. Ana kategoriler gerçek kategori olarak kalır
// (demo- öneki yok); alt kategoriler bunlara bağlanır. Sıra önemlidir:
// ana kategoriler alt kategorilerden önce oluşturulmalıdır.
const categories = [
  { slug: 'tesbih', name: 'Tesbih', icon: 'fa-gem', sortOrder: 10 },
  { slug: 'tablo', name: 'Tablo', icon: 'fa-palette', sortOrder: 20 },
  { slug: 'hobi', name: 'Hobi Ürünleri', icon: 'fa-box-open', sortOrder: 30 },
  { slug: 'demo-yagliboya-tablolar', name: 'Yağlıboya Tablolar', icon: 'fa-palette', sortOrder: 10, parent: 'tablo' },
  { slug: 'demo-akrilik-tablolar', name: 'Akrilik Tablolar', icon: 'fa-paintbrush', sortOrder: 20, parent: 'tablo' },
  { slug: 'demo-suluboya-tablolar', name: 'Suluboya Tablolar', icon: 'fa-droplet', sortOrder: 30, parent: 'tablo' },
  { slug: 'demo-hobi-urunleri', name: 'Boyama Setleri', icon: 'fa-box-open', sortOrder: 10, parent: 'hobi' },
];

const products = [
  {
    slug: 'demo-gun-batimi-manzara',
    name: 'Gün Batımı Manzarası — Yağlıboya',
    category: 'demo-yagliboya-tablolar',
    description: 'Tuval üzerine yağlıboya, sıcak tonlarda gün batımı manzarası. Tek eser; imzalıdır.',
    attributes: [{ label: 'Teknik', value: 'Yağlıboya' }, { label: 'Yüzey', value: 'Tuval' }, { label: 'Eser tipi', value: 'Orijinal' }],
    featured: true,
    isNew: true,
    isCampaign: false,
    sortOrder: 10,
    image: 'demo-gun-batimi.webp',
    variants: [
      { sku: 'DEMO-YGB-001-5070', attributeValues: { boyut: '50x70 cm', cerceve: 'Çerçevesiz' }, price: 4500, compareAtPrice: null, stock: 1 },
    ],
  },
  {
    slug: 'demo-soyut-kompozisyon',
    name: 'Soyut Kompozisyon — Akrilik',
    category: 'demo-akrilik-tablolar',
    description: 'Canlı renklerle hazırlanmış modern soyut akrilik çalışma. Salon ve ofis duvarları için uygundur.',
    attributes: [{ label: 'Teknik', value: 'Akrilik' }, { label: 'Yüzey', value: 'Tuval' }, { label: 'Eser tipi', value: 'Orijinal' }],
    featured: true,
    isNew: true,
    isCampaign: true,
    sortOrder: 20,
    image: 'demo-soyut-kompozisyon.webp',
    variants: [
      { sku: 'DEMO-AKR-001-4060', attributeValues: { boyut: '40x60 cm', cerceve: 'Çerçevesiz' }, price: 2400, compareAtPrice: 2800, stock: 1 },
      { sku: 'DEMO-AKR-001-4060-C', attributeValues: { boyut: '40x60 cm', cerceve: 'Ahşap çerçeveli' }, price: 2950, compareAtPrice: 3400, stock: 1 },
    ],
  },
  {
    slug: 'demo-cicekli-naturmort',
    name: 'Çiçekli Natürmort — Suluboya',
    category: 'demo-suluboya-tablolar',
    description: 'Asitsiz suluboya kâğıdına çiçek natürmortu. Paspartulu olarak gönderilir.',
    attributes: [{ label: 'Teknik', value: 'Suluboya' }, { label: 'Yüzey', value: '300 gr suluboya kâğıdı' }, { label: 'Eser tipi', value: 'Orijinal' }],
    featured: false,
    isNew: true,
    isCampaign: false,
    sortOrder: 30,
    image: 'demo-cicekli-naturmort.webp',
    variants: [
      { sku: 'DEMO-SLB-001-3040', attributeValues: { boyut: '30x40 cm', cerceve: 'Paspartulu' }, price: 1350, compareAtPrice: null, stock: 1 },
    ],
  },
  {
    slug: 'demo-istanbul-silueti-baski',
    name: 'İstanbul Silueti — Fine Art Baskı',
    category: 'demo-akrilik-tablolar',
    description: 'Orijinal akrilik eserden üretilmiş sınırlı sayıda numaralı fine art baskı.',
    attributes: [{ label: 'Teknik', value: 'Giclée baskı' }, { label: 'Eser tipi', value: 'Numaralı baskı' }],
    featured: false,
    isNew: false,
    isCampaign: false,
    sortOrder: 40,
    image: 'demo-istanbul-silueti.webp',
    variants: [
      { sku: 'DEMO-BSK-001-3045', attributeValues: { boyut: '30x45 cm', cerceve: 'Çerçevesiz' }, price: 650, compareAtPrice: 750, stock: 20 },
      { sku: 'DEMO-BSK-001-5075', attributeValues: { boyut: '50x75 cm', cerceve: 'Çerçevesiz' }, price: 990, compareAtPrice: 1150, stock: 10 },
    ],
  },
  {
    slug: 'demo-baslangic-boyama-seti',
    name: 'Başlangıç Akrilik Boyama Seti',
    category: 'demo-hobi-urunleri',
    description: '12 renk akrilik boya, 3 fırça ve 30x40 cm tuvalden oluşan hobi başlangıç seti.',
    attributes: [{ label: 'İçerik', value: '12 renk boya, 3 fırça, 1 tuval' }, { label: 'Ürün tipi', value: 'Hobi seti' }],
    featured: false,
    isNew: true,
    isCampaign: false,
    sortOrder: 50,
    image: 'demo-boyama-seti.webp',
    variants: [
      { sku: 'DEMO-HOB-001', attributeValues: { icerik: 'Standart set' }, price: 480, compareAtPrice: 550, stock: 25 },
    ],
  },
];

async function getOrCreateCategory(client, input, parentId = null) {
  const level = parentId ? 2 : 1;
  const existing = await client.query('SELECT id FROM categories WHERE slug=$1', [input.slug]);
  if (existing.rows.length) {
    // Yalnızca demo kategorilerinin adı ve yeri güncellenir; gerçek ana kategorilere dokunulmaz.
    if (input.slug.startsWith('demo-')) {
      await client.query(
        'UPDATE categories SET name=$2, parent_id=$3, level=$4, sort_order=$5 WHERE id=$1',
        [existing.rows[0].id, input.name, parentId, level, input.sortOrder]
      );
    }
    return { id: existing.rows[0].id, created: false };
  }
  const result = await client.query(
    `INSERT INTO categories (name, slug, parent_id, level, icon, sort_order, active)
     VALUES ($1, $2, $3, $4, $5, $6, true) RETURNING id`,
    [input.name, input.slug, parentId, level, input.icon, input.sortOrder]
  );
  return { id: result.rows[0].id, created: true };
}

async function getOrCreateProduct(client, input, categoryId) {
  const existing = await client.query('SELECT id FROM products WHERE slug=$1', [input.slug]);
  if (existing.rows.length) {
    await client.query(
      `UPDATE products
       SET category_id=$2, name=$3, description=$4, attributes=$5::jsonb,
           featured=$6, is_new=$7, is_campaign=$8, sort_order=$9, active=true, updated_at=NOW()
       WHERE id=$1`,
      [existing.rows[0].id, categoryId, input.name, input.description, JSON.stringify(input.attributes), input.featured, input.isNew, input.isCampaign, input.sortOrder]
    );
    return { id: existing.rows[0].id, created: false };
  }
  const result = await client.query(
    `INSERT INTO products
       (category_id, name, slug, description, attributes, featured, is_new, is_campaign, sort_order, active)
     VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8, $9, true)
     RETURNING id`,
    [categoryId, input.name, input.slug, input.description, JSON.stringify(input.attributes), input.featured, input.isNew, input.isCampaign, input.sortOrder]
  );
  return { id: result.rows[0].id, created: true };
}

async function ensureVariant(client, productId, input) {
  const existing = await client.query('SELECT id, product_id FROM product_variants WHERE sku=$1', [input.sku]);
  if (existing.rows.length && existing.rows[0].product_id !== productId) {
    throw new Error(`Demo SKU başka bir üründe kullanılıyor: ${input.sku}`);
  }
  if (existing.rows.length) {
    await client.query(
      `UPDATE product_variants
       SET attribute_values=$2::jsonb, price=$3, compare_at_price=$4, stock=$5, active=true, updated_at=NOW()
       WHERE id=$1`,
      [existing.rows[0].id, JSON.stringify(input.attributeValues), input.price, input.compareAtPrice, input.stock]
    );
    return { id: existing.rows[0].id, created: false };
  }
  const result = await client.query(
    `INSERT INTO product_variants
       (product_id, sku, attribute_values, price, compare_at_price, stock, sort_order, active)
     VALUES ($1, $2, $3::jsonb, $4, $5, $6, $7, true)
     RETURNING id`,
    [productId, input.sku, JSON.stringify(input.attributeValues), input.price, input.compareAtPrice, input.stock, 0]
  );
  return { id: result.rows[0].id, created: true };
}

const ASSET_DIR = path.join(__dirname, '../seed-assets/demo');
const PRODUCT_UPLOAD_DIR = path.join(__dirname, '../uploads/products');

// Görseli uploads/products altına kopyalar (varsa dokunmaz) ve yayın URL'sini döner.
function installImage(fileName) {
  const source = path.join(ASSET_DIR, fileName);
  const target = path.join(PRODUCT_UPLOAD_DIR, fileName);
  if (!fs.existsSync(target)) {
    fs.mkdirSync(PRODUCT_UPLOAD_DIR, { recursive: true });
    fs.copyFileSync(source, target);
  }
  return `/uploads/products/${fileName}`;
}

async function ensureImage(client, productId, fileName) {
  const url = installImage(fileName);
  // Eski demo placeholder görsellerini kaldır.
  await client.query(
    "DELETE FROM product_images WHERE product_id=$1 AND url LIKE 'https://placehold.co/%'",
    [productId]
  );
  const existing = await client.query('SELECT id FROM product_images WHERE product_id=$1 AND url=$2', [productId, url]);
  if (existing.rows.length) return false;
  await client.query(
    `INSERT INTO product_images (product_id, url, media_type, sort_order, is_primary)
     VALUES ($1, $2, 'image', 0, true)`,
    [productId, url]
  );
  return true;
}

async function main() {
  const client = await pool.connect();
  const summary = { categoriesCreated: 0, productsCreated: 0, variantsCreated: 0, imagesCreated: 0, products: [] };
  try {
    await client.query('BEGIN');
    const categoryIds = new Map();
    for (const category of categories) {
      const result = await getOrCreateCategory(client, category, category.parent ? categoryIds.get(category.parent) : null);
      categoryIds.set(category.slug, result.id);
      if (result.created) summary.categoriesCreated++;
    }

    for (const product of products) {
      const productResult = await getOrCreateProduct(client, product, categoryIds.get(product.category));
      if (productResult.created) summary.productsCreated++;
      for (const variant of product.variants) {
        const variantResult = await ensureVariant(client, productResult.id, variant);
        if (variantResult.created) summary.variantsCreated++;
      }
      if (await ensureImage(client, productResult.id, product.image)) summary.imagesCreated++;
      summary.products.push(product.name);
    }
    await client.query('COMMIT');
    console.log(JSON.stringify(summary, null, 2));
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((error) => {
  console.error('Demo ürün seed hatası:', error.message);
  process.exitCode = 1;
});

