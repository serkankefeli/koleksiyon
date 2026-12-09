# koleksiyon.me Sistem Mimarisi ve Teknik Dokümantasyon

Bu belge, `koleksiyon.me` e-ticaret sisteminin teknik altyapısını, kullanılan
teknolojileri, temel iş akışlarını, veri modelini, güvenlik yaklaşımını ve
işletim adımlarını açıklar. Projeyi geliştirecek, sunucuya kuracak veya bakımını
üstlenecek kişiler için teknik devir dokümanı olarak hazırlanmıştır.

> Son güncelleme: 29 Temmuz 2026  
> Uygulama türü: Tesbih, el yapımı tablo ve hobi ürünleri için e-ticaret sistemi

## 1. Sistemin genel yapısı

Uygulama üç ana parçadan oluşur:

1. **Angular frontend:** Mağaza, müşteri hesabı ve admin paneli.
2. **Node.js/Express backend:** REST API, iş kuralları, yetkilendirme ve
   entegrasyonlar.
3. **PostgreSQL veritabanı:** Ürün, kullanıcı, sipariş, ödeme, içerik ve
   operasyon verileri.

```mermaid
flowchart LR
    U["Ziyaretçi / Müşteri"] --> A["Angular uygulaması"]
    AD["Admin"] --> A
    A -->|"/api istekleri"| E["Node.js + Express API"]
    E --> P[("PostgreSQL 16")]
    E --> F["Kalıcı uploads alanı"]
    E --> I["iyzico"]
    E --> M["SMTP / Nodemailer"]
    E --> S["Netgsm SMS"]
    E --> K["Kargo servisleri / webhook"]
    N["Nginx"] --> A
    N -->|"/api ve /uploads proxy"| E
```

Frontend doğrudan veritabanına bağlanmaz. Bütün veriler `/api` ile başlayan
backend uç noktalarından alınır. Backend, PostgreSQL sorgularını çalıştırır,
yetki ve iş kurallarını uygular, gerekiyorsa harici servislere bağlanır.

## 2. Kullanılan diller ve teknolojiler

| Katman | Dil / teknoloji | Kullanım amacı |
|---|---|---|
| Frontend | TypeScript 5.9 | Angular bileşenleri, servisler ve iş mantığı |
| Frontend | Angular 20 | Mağaza, müşteri hesabı ve admin paneli |
| Frontend | HTML / Angular Template | Dinamik ekran şablonları |
| Frontend | CSS | Responsive tasarım ve yönetilebilir tema renkleri |
| Frontend | RxJS | HTTP istekleri ve Angular veri akışı |
| Backend | JavaScript / Node.js 20+ | Sunucu uygulaması ve iş kuralları |
| Backend | Express 4 | REST API ve middleware altyapısı |
| Veritabanı | PostgreSQL 16 | İlişkisel veri saklama ve transaction yönetimi |
| Veritabanı erişimi | `pg` | PostgreSQL bağlantı havuzu ve parametrik SQL |
| Kimlik doğrulama | JWT + HttpOnly cookie | Admin ve müşteri oturumları |
| Parola güvenliği | bcrypt | Parola hashleme |
| Dosya yükleme | Multer | Ürün, logo, blog ve Pazar Yeri görselleri |
| Ödeme | iyzipay / iyzico | Ödeme formu, callback ve iadeler |
| E-posta | Nodemailer / SMTP | Sipariş, kargo, stok ve destek bildirimleri |
| SMS | Netgsm | Yapılandırmaya bağlı müşteri bildirimleri |
| Web sunucusu | Nginx | Angular dosyalarını sunma ve API proxy |
| Konteyner | Docker / Docker Compose | Frontend, backend ve veritabanını işletme |
| CI | GitHub Actions | Backend testleri ve Angular production build |
| Operasyon | Bash / PowerShell | Veritabanı yedekleme ve doğrulama |

Projede ORM kullanılmaz. Backend, `pg` paketi üzerinden parametrik SQL
sorguları çalıştırır. Bu yaklaşım sorguların görünür ve kontrol edilebilir
kalmasını sağlar; yeni alan veya tablo eklendiğinde migration dosyasının da
güncellenmesi gerekir.

## 3. Klasör yapısı

```text
koleksiyon/
├── backend/
│   ├── middleware/       Yetkilendirme ve audit middleware'leri
│   ├── migrations/       PostgreSQL şema ve idempotent migration
│   ├── routes/           REST API modülleri
│   ├── scripts/          Preflight ve bakım yardımcıları
│   ├── services/         Ödeme, iade, kargo, token ve bildirim servisleri
│   ├── tests/            Node.js testleri
│   ├── uploads/          Yerel geliştirme dosya yüklemeleri
│   ├── utils/            Mail, SMS, sanitizasyon ve operasyon yardımcıları
│   ├── db.js             PostgreSQL bağlantı havuzu
│   └── server.js         Express uygulamasının giriş noktası
├── frontend/
│   ├── public/           Statik frontend dosyaları
│   ├── src/app/core/     API, auth, sepet, tema ve içerik servisleri
│   ├── src/app/pages/    Mağaza, müşteri ve admin sayfaları
│   ├── src/app/shared/   Layout, ürün kartı, ikon ve ortak bileşenler
│   ├── src/index.css     Genel tasarım sistemi ve responsive stiller
│   └── src/main.ts       Angular uygulamasının giriş noktası
├── scripts/              Yedekleme ve yedek doğrulama araçları
├── .github/workflows/    CI iş akışı
├── docker-compose.yml    Production servis tanımları
├── README.md             Hızlı başlangıç
├── DEPLOY.md             Yayına alma rehberi
└── SISTEM_MIMARISI.md    Bu belge
```

## 4. Frontend mimarisi

Frontend tek bir Angular uygulamasıdır fakat üç ayrı kullanım alanı sunar.

### 4.1 Mağaza

`StoreLayoutComponent` altında çalışan mağaza ekranları:

- Ana sayfa olarak çalışan dinamik Pazar Yeri, slider ve ilan panosu
- Ürün kataloğu, arama, sıralama ve filtreleme
- Ürün detayları ve varyant seçimi
- Sepet
- Checkout
- Sipariş onay ve sipariş sorgulama
- Blog liste ve yazı detayları
- Hakkımızda, iletişim ve yasal sayfalar
- Çerez tercih merkezi

### 4.2 Müşteri hesabı

`AccountLayoutComponent` ve `customerGuard` ile korunan alanlar:

- Hesap özeti
- Profil ve parola yönetimi
- Adres defteri
- Sipariş geçmişi
- İade talepleri
- Favoriler

Kayıt, giriş, e-posta doğrulama, şifremi unuttum ve şifre sıfırlama ekranları
hesap alanının dışında erişilebilir.

### 4.3 Admin paneli

`AdminLayoutComponent` ve `adminGuard` ile korunan yönetim modülleri:

- Yönetim paneli ve satış özetleri
- Ürün, varyant, stok, fotoğraf ve video yönetimi
- Pazar Yeri slider, ilan panosu ve öne çıkan ürünler
- Kategoriler
- Sipariş, ödeme durumu ve kargo yönetimi
- İade talepleri ve ödeme iadeleri
- Stok gelince haber ver talepleri
- Müşteri hesapları, siparişleri ve favorileri
- Müşteri ilgisi ve favori analizleri
- İletişim mesajları, ekip notu ve e-posta yanıtı
- Kuponlar ve müşteri atamaları
- Yorum moderasyonu
- Dinamik blog editörü, kapak, SEO, taslak ve yayınlama
- Kurumsal ve yasal sayfa editörü
- Operasyon/audit kayıtları
- Dinamik navbar bağlantı ve sıralama yönetimi
- Kargo firmaları, takip şablonları ve teslimat ücretleri
- Logo, renk, firma, ödeme, SMTP ve SMS ayarları

### 4.4 Frontend servisleri

| Servis | Görevi |
|---|---|
| `ApiService` | `/api` tabanlı GET, POST, PUT ve DELETE istekleri |
| `AuthService` | Admin ve müşteri oturum durumunu yönetme |
| `authInterceptor` | API isteklerinde oturum ve güvenlik davranışı |
| `CartService` | Sepeti tarayıcı tarafında yönetme |
| `WishlistService` | Favori ürün durumunu yönetme |
| `SettingsService` | Logo ve dinamik renk ayarlarını yükleme |
| `ContentService` | Kurumsal/yasal içerikleri başlangıçta yükleme |
| `CookieConsentService` | Çerez tercihlerini saklama ve uygulama |
| `SeoService` | Sayfa meta etiketleri, canonical ve JSON-LD verilerini yönetme |

Uygulama açılırken `SettingsService` ve `ContentService` initializer olarak
çalışır. Böylece logo, navbar, buton ve yazı renklerinin eski varsayılan
değerlere kısa süreli dönmesi önlenir.

### 4.5 SEO ve GEO katmanı

- Genel sayfalar dinamik başlık, açıklama, canonical, robots, Open Graph ve
  Twitter meta etiketleri üretir.
- Ürün detaylarında `Product`, `AggregateOffer` ve `BreadcrumbList`; blog
  detaylarında `BlogPosting` ve `BreadcrumbList`; mağaza genelinde
  `OnlineStore`, `Organization` ve `WebSite` JSON-LD verileri kullanılır.
- `/sitemap.xml`, etkin ürünleri ve yayımlanmış blog yazılarını görsel ve
  güncelleme tarihleriyle otomatik listeler.
- `/llms.txt`, yapay zekâ sistemlerine sitenin kapsamını ve güvenilir kaynak
  adreslerini bildirir.
- `/llms-full.txt`, herkese açık katalog ve blog verisinden güncel, okunabilir
  bir kaynak özeti üretir.
- Üretimde `SITE_URL=https://koleksiyon.me` tanımlanmalıdır. Canonical, sitemap
  ve GEO kaynak adresleri bu kök adresi kullanır.

## 5. Backend mimarisi

Express uygulamasının başlangıç dosyası `backend/server.js` dosyasıdır.

Bir API isteğinin genel sırası:

```mermaid
sequenceDiagram
    participant B as Tarayıcı
    participant E as Express
    participant M as Middleware
    participant R as Route/Service
    participant D as PostgreSQL

    B->>E: /api/... isteği
    E->>M: Request ID, güvenlik header'ları, rate limit
    M->>M: Varsa JWT ve hesap durumunu doğrula
    M->>R: Yetkili isteği aktar
    R->>D: Parametrik SQL / transaction
    D-->>R: Sonuç
    R-->>B: JSON yanıtı
```

Başlıca API grupları:

| API grubu | Sorumluluk |
|---|---|
| `/api/auth` | Admin giriş, çıkış ve oturum bilgisi |
| `/api/customer-auth` | Müşteri kayıt, giriş, doğrulama ve parola sıfırlama |
| `/api/customers` | Müşteri profili, adres, sipariş ve favoriler |
| `/api/admin-customers` | Admin müşteri yönetimi ve detayları |
| `/api/categories` | Kategori ağacı |
| `/api/products` | Admin ürün, varyant ve medya yönetimi |
| `/api/catalog` | Mağazaya açık ürün liste ve detay verileri |
| `/api/checkout` | Sepet doğrulama, sipariş ve ödeme akışı |
| `/api/orders` | Admin sipariş, durum ve iade işlemleri |
| `/api/shipping` | Kargo firmaları, takip ve webhook |
| `/api/returns` | Müşteri ve admin iade talepleri |
| `/api/coupons` | Kupon doğrulama ve admin kupon yönetimi |
| `/api/reviews` | Ürün yorumları ve moderasyon |
| `/api/stock-notifications` | Stok bildirim talepleri ve e-posta gönderimi |
| `/api/contact` | İletişim formu ve admin destek merkezi |
| `/api/blog` | Public blog ve admin içerik yönetimi |
| `/api/marketplace` | Pazar Yeri dinamik içerikleri |
| `/api/settings` | Site görünümü ve entegrasyon ayarları |
| `/api/contracts` | Kurumsal ve yasal sayfa içerikleri |
| `/api/insights` | Favori ve müşteri ilgisi analizleri |
| `/api/audit-logs` | Admin işlem ve sunucu hata kayıtları |
| `/api/feeds` | Google Shopping ve Trendyol XML beslemeleri |
| `/api/health` | Process canlılık kontrolü |
| `/api/ready` | Veritabanı ve production hazırlık kontrolü |

## 6. PostgreSQL veritabanı

Veritabanı PostgreSQL 16 kullanır. Bağlantı `backend/db.js` içindeki `pg.Pool`
üzerinden kurulur. Havuz en fazla 20 bağlantı kullanır.

Şema `backend/migrations/001_migrate.js` dosyasındadır. Migration idempotent
tasarlanmıştır; `CREATE TABLE IF NOT EXISTS` ve `ADD COLUMN IF NOT EXISTS`
ifadeleri sayesinde mevcut veriyi silmeden yeniden çalıştırılabilir.

### 6.1 Temel tablolar

| Tablo | İçerik |
|---|---|
| `users` | Admin ve müşteri hesapları, rol, parola hash'i, oturum sürümü |
| `account_tokens` | Hashlenmiş e-posta doğrulama ve parola sıfırlama tokenları |
| `customer_addresses` | Müşteri adres defteri |
| `categories` | Hiyerarşik ürün kategorileri |
| `products` | Ürün ana kayıtları |
| `product_variants` | SKU, fiyat, stok ve JSONB varyant özellikleri |
| `product_images` | Ürün/varyant fotoğraf ve videoları |
| `orders` | Müşteri, adres, ödeme, kargo ve iade durumları |
| `order_items` | Sipariş anındaki ürün/varyant ve fiyat görüntüsü |
| `payment_logs` | Ödeme sağlayıcısı işlem kayıtları |
| `shipment_events` | Kargo durum zaman çizelgesi |
| `return_requests` | Müşteri iade talepleri ve admin kararı |
| `wishlist_items` | Müşteri favorileri |
| `product_reviews` | Puan, yorum ve moderasyon bilgileri |
| `coupons` | Kupon kuralları, kapsamı ve limitleri |
| `coupon_assignments` | Müşteriye özel kupon atamaları |
| `coupon_usages` | Kupon kullanım geçmişi |
| `stock_notifications` | Stok gelince haber ver talepleri |
| `contact_messages` | İletişim mesajları, ekip notu ve yanıt geçmişi |
| `blog_posts` | Blog içeriği, SEO, kategori, kapak ve yayın durumu |
| `app_config` | Site ayarları ve dinamik JSON yapılandırmalar |
| `admin_audit_logs` | Admin yazma işlemlerinin güvenli özeti |
| `app_error_logs` | Sunucu hataları ve request ID bilgisi |

### 6.2 Temel ilişkiler

```mermaid
erDiagram
    USERS ||--o{ CUSTOMER_ADDRESSES : "adresleri"
    USERS ||--o{ ORDERS : "siparişleri"
    USERS ||--o{ WISHLIST_ITEMS : "favorileri"
    USERS ||--o{ PRODUCT_REVIEWS : "yorumları"
    CATEGORIES ||--o{ PRODUCTS : "ürünleri"
    PRODUCTS ||--o{ PRODUCT_VARIANTS : "varyantları"
    PRODUCTS ||--o{ PRODUCT_IMAGES : "medyaları"
    PRODUCT_VARIANTS ||--o{ PRODUCT_IMAGES : "varyant medyaları"
    PRODUCT_VARIANTS ||--o{ STOCK_NOTIFICATIONS : "stok talepleri"
    ORDERS ||--o{ ORDER_ITEMS : "kalemleri"
    ORDERS ||--o{ SHIPMENT_EVENTS : "kargo olayları"
    ORDERS ||--o{ RETURN_REQUESTS : "iade talepleri"
    COUPONS ||--o{ COUPON_ASSIGNMENTS : "müşteri atamaları"
    COUPONS ||--o{ COUPON_USAGES : "kullanımları"
```

Sipariş kalemlerinde ürün adı, varyant bilgisi ve fiyat ayrıca saklanır. Böylece
ürün daha sonra değiştirilse bile geçmiş siparişin ticari kaydı bozulmaz.

## 7. Temel iş akışları

### 7.1 Ürün ve stok

1. Admin ürün oluşturur.
2. Ürüne bir veya daha fazla varyant, SKU, fiyat ve stok tanımlar.
3. Fotoğraf/video yükler ve birincil görseli belirler.
4. Aktif ürünler public katalog API'sinde görünür.
5. Stok sıfırsa müşteri e-posta ile stok bildirimi isteyebilir.
6. Stok tekrar pozitif olduğunda bekleyen talepler otomatik veya admin
   tarafından manuel olarak gönderilebilir.

### 7.2 Sepet, sipariş ve ödeme

1. Sepet tarayıcıda tutulur.
2. Checkout sırasında frontend yalnızca `variantId` ve miktar gönderir.
3. Backend fiyatı ve stoğu veritabanından yeniden okur; istemciden gelen fiyata
   güvenmez.
4. Kupon backend üzerinde doğrulanır.
5. Sipariş ve sipariş kalemleri transaction içinde oluşturulur.
6. Development ortamında iyzico anahtarları yoksa demo ödeme kullanılabilir.
7. Production ortamında geçerli iyzico yapılandırması zorunludur.
8. iyzico callback sonucu doğrulanarak sipariş `paid` durumuna geçirilir.
9. Başarılı ödeme sonrasında onay e-postası gönderilir.

### 7.3 Kargo

Admin siparişe kargo firması ve takip numarası ekler. Desteklenen firmalar için
takip bağlantısı üretilir. MNG adı geriye dönük veri uyumluluğu için kabul
edilir ancak kullanıcıya **DHL eCommerce** olarak gösterilir. Özel kargo
firmaları da güvenli biçimde tanımlanabilir.

Kargo olayları `shipment_events` tablosunda zaman çizelgesi olarak saklanır.
Webhook istekleri `SHIPPING_WEBHOOK_SECRET` ile doğrulanır.

### 7.4 İade

1. Müşteri uygun sipariş için iade talebi oluşturur.
2. Admin talebi inceler, not ekler, onaylar veya reddeder.
3. Ödenmiş siparişte iyzico iadesi kalem bazlı yapılabilir.
4. Başarılı iade transaction içinde sipariş/iade durumunu ve stoğu günceller.
5. Ağ sonucunun belirsiz olduğu durumlar otomatik tekrar yerine manuel
   incelemeye alınır; mükerrer para iadesi riski azaltılır.

### 7.5 Dinamik içerik

- Site ayarları ve renkler `app_config` üzerinden yüklenir.
- Hakkımızda ve yasal sayfalar admin editöründen güncellenir.
- Pazar Yeri slider ve ilan panosu tamamen dinamiktir.
- Blog yazıları taslak veya yayında olabilir; kapak, kategori, yazar, özet ve
  SEO bilgileri taşır.
- İletişim mesajları okunabilir, ekip notu eklenebilir ve SMTP üzerinden
  müşteriye yanıtlanabilir.

## 8. Kimlik doğrulama ve yetkilendirme

Sistemde iki rol bulunur:

- `admin`
- `customer`

Giriş sonrasında HS256 algoritmalı JWT oluşturulur. Tarayıcı oturumu
`koleksiyon_session` isimli cookie ile taşınır:

- `HttpOnly`: JavaScript tokenı okuyamaz.
- `SameSite=Lax`: Siteler arası istek riskini azaltır.
- `Secure`: Production ortamında yalnızca HTTPS üzerinden gönderilir.

Backend her korumalı istekte:

1. JWT imzasını ve rolünü kontrol eder.
2. Kullanıcının hâlâ aktif olduğunu doğrular.
3. Veritabanındaki rolün token rolüyle eşleştiğini kontrol eder.
4. `token_version` değerini kontrol eder.

`token_version` yükseltildiğinde eski oturumların tamamı geçersiz olur. Parolalar
bcrypt ile hashlenir; düz metin parola saklanmaz. E-posta doğrulama ve parola
sıfırlama tokenları da veritabanına düz metin yerine hash olarak yazılır.

## 9. Güvenlik önlemleri

- SQL sorgularında parametrik değerler kullanılır.
- Admin ve müşteri API'leri rol middleware'leriyle korunur.
- Login, kayıt, parola ve genel API uçlarında rate limiting vardır.
- Güvenlik header'ları ve Content Security Policy uygulanır.
- Sunucu `X-Powered-By` bilgisini kaldırır.
- Üretimde HTTPS/HSTS davranışı etkinleşir.
- Yüklenen dosyalarda yalnızca uzantı/MIME değil, gerçek dosya imzası kontrol
  edilir.
- SVG logo içeriği temizlenir; script ve dış kaynak enjeksiyonu reddedilir.
- Yasal HTML içerikleri izin verilen etiketlere indirgenir.
- Blog içeriği güvenli Markdown alt kümesi olarak render edilir.
- Audit kayıtlarına parola, token ve istek gövdesi yazılmaz.
- IP adresleri audit içinde düz metin yerine hashlenir.
- Hata mesajlarındaki bağlantı ve kimlik bilgileri maskelenir.
- Bakım modu admin dışındaki hesaplar için trafiği durdurabilir.
- Production readiness kontrolü HTTPS, veritabanı ve ödeme ayarlarını doğrular.

### SEO ve GEO güvenliği

- Yönetim, hesap, sepet, ödeme ve sipariş sonucu ekranları arama motorlarına
  `noindex, nofollow` olarak bildirilir.
- `robots.txt`, özel ekranları ve özel API yollarını hem genel tarayıcılara hem
  de yapay zekâ arama botlarına kapatır.
- `llms-full.txt` yalnızca herkese açık ürün, blog ve mağaza bilgilerini
  kullanır; müşteri veya yönetim verisini dışarı çıkarmaz.

## 10. Harici entegrasyonlar

### iyzico

- Checkout formu oluşturma
- Callback doğrulama
- Sipariş ödeme durumunu güncelleme
- Tam veya kalem bazlı iade
- Belirsiz iade sonucunda manuel mutabakat

### SMTP

SMTP ayarları admin panelinden yönetilir. Nodemailer şu bildirimlerde kullanılır:

- Sipariş onayı
- Kargoya verildi bildirimi
- Stok yeniden geldi bildirimi
- İletişim formunun admine iletilmesi
- Admin panelinden müşteriye destek yanıtı
- Hesap doğrulama ve parola sıfırlama

### Netgsm

Netgsm kullanıcı bilgileri ve gönderici başlığı ayarlardan yönetilir. SMS
entegrasyonu etkin değilse temel e-ticaret akışı çalışmaya devam eder.

### Kargo

Sistem yerleşik taşıyıcıları ve admin tarafından tanımlanan özel taşıyıcıları
destekler. Taşıyıcı webhook'ları gizli anahtarla doğrulanır.

### Ürün beslemeleri

- Google Shopping XML
- Trendyol XML

Beslemeler aktif katalog verilerinden dinamik oluşturulur.

## 11. Dosya ve medya saklama

Medya işlemleri ortak `mediaStorage` servisi üzerinden yürütülür:

- Ürün fotoğraf ve videoları
- Site logosu
- Pazar Yeri slider görselleri
- Blog kapak görselleri

Servis `local`, `r2` ve S3 uyumlu depolama sürücülerini destekler. Yerel geliştirme
modunda dosyalar `/uploads` altında tutulur. Production'da dosyalar object
storage'a yüklenir ve `MEDIA_BASE_URL` ile tanımlanan özel CDN domaininden sunulur.
Dosya adları benzersiz ve değişmezdir; bu nedenle bir yıllık `immutable` cache
başlığı güvenle kullanılabilir.

Veritabanında dosya içeriği/BLOB tutulmaz; yalnızca medya adresi saklanır. Eski
`/uploads/...` kayıtları geriye dönük uyumluluk için servis edilmeye devam eder.
Yerel sürücü kullanılıyorsa `koleksiyon_uploads` volume'u ayrıca yedeklenmelidir.
R2/S3 kullanılıyorsa bucket versioning, lifecycle ve ayrı yedek politikası
depolama sağlayıcısında yapılandırılmalıdır.

## 12. Ortam değişkenleri

Temel ortam değişkenleri:

| Değişken | Açıklama |
|---|---|
| `NODE_ENV` | `development` veya `production` |
| `PORT` | Backend portu, varsayılan `4000` |
| `DATABASE_URL` | Tek parça PostgreSQL bağlantı adresi |
| `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, `PGPASSWORD` | Ayrı DB bağlantı değerleri |
| `JWT_SECRET` | En az 32 karakterlik JWT anahtarı |
| `ADMIN_EMAIL` | İlk admin hesabının e-posta adresi |
| `ADMIN_PASSWORD` | İlk admin hesabının parolası |
| `SITE_URL` | Public site adresi ve callback tabanı |
| `IYZICO_API_KEY` | iyzico API anahtarı |
| `IYZICO_SECRET_KEY` | iyzico secret anahtarı |
| `IYZICO_MODE` | `sandbox` veya `production` |
| `IYZICO_BASE_URL` | Gerekirse özel iyzico API adresi |
| `SHIPPING_WEBHOOK_SECRET` | Kargo webhook imza/gizli anahtarı |
| `MEDIA_STORAGE_DRIVER` | `local`, `r2` veya `s3` |
| `MEDIA_BASE_URL` | Medyanın sunulduğu özel HTTPS/CDN adresi |
| `MEDIA_S3_ENDPOINT` | R2/S3 API endpoint adresi |
| `MEDIA_S3_REGION` | S3 bölgesi; R2 için `auto` |
| `MEDIA_S3_BUCKET` | Medya bucket adı |
| `MEDIA_S3_ACCESS_KEY_ID` | Sınırlı yetkili object storage erişim anahtarı |
| `MEDIA_S3_SECRET_ACCESS_KEY` | Object storage gizli anahtarı |
| `APP_PORT` | Docker frontend dış portu, varsayılan `8081` |

Gerçek `.env` dosyaları Git'e eklenmemelidir. Repoda yalnızca örnek/placeholder
değerler bulunmalıdır.

## 13. Yerel geliştirme

Gereksinimler:

- Node.js 20 veya üzeri
- npm
- PostgreSQL 16 veya Docker

### Backend

```bash
cd backend
cp .env.example .env
npm install
npm run migrate
npm run dev
```

Backend `http://localhost:4000` adresinde çalışır.

### Frontend

Başka bir terminalde:

```bash
cd frontend
npm install
npm run dev
```

Angular geliştirme sunucusu `http://localhost:5173` adresinde çalışır.
`proxy.conf.json`, `/api` ve gerekli backend isteklerini port 4000'e yönlendirir.

### Admin

```text
http://localhost:5173/admin/login
```

İlk admin hesabı migration sırasında, veritabanında henüz kullanıcı yoksa
`ADMIN_EMAIL` ve `ADMIN_PASSWORD` değerleriyle oluşturulur.

## 14. Test ve kalite kontrol

Backend testleri:

```bash
cd backend
npm test
```

Test kapsamı içinde şunlar bulunur:

- Oturum cookie güvenliği
- Hesap tokenları
- Checkout doğrulama
- Kupon erişimi
- Ödeme oturumu ve iadeler
- Kargo normalizasyonu
- Stok bildirimleri
- İade durum geçişleri
- Yorum moderasyonu
- HTML/SVG sanitizasyonu
- Dosya imzası kontrolü
- Pazar Yeri içerik doğrulama
- Audit ve operasyon güvenliği

Frontend production build:

```bash
cd frontend
npm run build
```

GitHub Actions, `main` branch pushlarında ve pull request'lerde:

1. `npm ci`
2. Backend testleri
3. Frontend `ng build`

adımlarını çalıştırır.

## 15. Docker ve production dağıtımı

Docker Compose üç servis çalıştırır:

| Servis | İç port / dış port | Görev |
|---|---|---|
| `db` | `5432`, hostta `127.0.0.1:5436` | PostgreSQL 16 |
| `backend` | `4000` | Express API |
| `frontend` | `80`, hostta varsayılan `8081` | Angular + Nginx |

Servis bağımlılıkları:

1. PostgreSQL sağlıklı hale gelir.
2. Backend başlar ve `/api/ready` healthcheck'ini geçer.
3. Frontend başlar.

Production kurulumu:

```bash
cp .env.example .env
# Güçlü parolaları, JWT secret ve gerçek entegrasyon bilgilerini girin.
docker compose config --quiet
docker compose up -d --build
docker compose exec backend npm run migrate
docker compose exec backend npm run preflight
docker compose ps
```

Domain ve TLS işlemleri host Nginx/Certbot üzerinden yapılır. Ayrıntılı adımlar
`DEPLOY.md` dosyasındadır.

## 16. Sağlık kontrolü ve operasyon

- `/api/health`: Node.js process çalışıyor mu?
- `/api/ready`: Veritabanı, gerekli tablolar ve production ayarları hazır mı?
- `npm run preflight`: Yayına çıkmadan önce komut satırı hazırlık kontrolü.
- Admin **Operasyon Kayıtları**: Yazma işlemleri ve son sunucu hataları.

Her istek için request ID üretilir. Bu ID, admin audit kaydıyla sunucu hata
kaydını ilişkilendirmek için kullanılabilir.

## 17. Yedekleme

Windows:

```powershell
.\scripts\backup-db.ps1 -OutputDirectory D:\koleksiyon-yedekleri
.\scripts\verify-backup.ps1 -BackupFile D:\koleksiyon-yedekleri\koleksiyon-db-TARIH.dump
```

Linux:

```bash
./scripts/backup-db.sh /var/backups/koleksiyon
./scripts/verify-backup.sh /var/backups/koleksiyon/koleksiyon-db-TARIH.dump
```

Yedek doğrulama SHA256 ve `pg_restore --list` kontrollerini içerir. Doğrulanmamış
bir dump dosyası güvenilir yedek sayılmamalıdır.

Önerilen production planı:

- Günlük PostgreSQL yedeği
- Upload volume'unun günlük veya artımlı yedeği
- Yedeklerin sunucudan farklı bir konumda saklanması
- Düzenli geri yükleme provası
- Güncelleme öncesinde manuel doğrulanmış yedek

## 18. Yeni geliştirme eklerken izlenecek yol

Yeni bir özellik eklenirken önerilen sıra:

1. Gerekli veritabanı alanını idempotent migration'a ekleyin.
2. Backend route ve servislerinde iş kurallarını uygulayın.
3. Her SQL sorgusunda parametre kullanın.
4. Admin/müşteri rol kontrolünü backend üzerinde yapın.
5. Angular servis veya sayfasını API'ye bağlayın.
6. Responsive masaüstü ve mobil görünümü kontrol edin.
7. Güvenlik veya iş kuralı için backend testi ekleyin.
8. `npm test` ve `npm run build` çalıştırın.
9. Admin ve mağaza ekranlarında smoke test yapın.
10. Migration, yedek ve geri dönüş etkisini deploy notuna ekleyin.

## 19. Önemli teknik notlar

- Eski React/Vite tasarımı artık aktif mimari değildir. Geçerli frontend Angular
  uygulamasıdır.
- Fiyat ve stok konusunda frontend verisine güvenilmez; backend veritabanından
  yeniden hesaplar.
- Production ortamında iyzico anahtarları olmadan gerçek ödeme alınmaz.
- Migration veri silmez; ancak production değişikliğinden önce yine de yedek
  alınmalıdır.
- Veritabanı yedeği upload dosyalarını kapsamaz.
- Admin panelinde görünen gizli entegrasyon parolaları API yanıtlarında açık
  biçimde geri döndürülmemelidir.
- Yeni public HTML içerikleri doğrudan render edilmeden önce temizlenmeli veya
  mevcut güvenli Markdown/HTML yardımcıları kullanılmalıdır.

## 20. İlgili belgeler

- Hızlı başlangıç: [`README.md`](README.md)
- Production kurulumu: [`DEPLOY.md`](DEPLOY.md)
- Veritabanı şeması: [`backend/migrations/001_migrate.js`](backend/migrations/001_migrate.js)
- API başlangıç noktası: [`backend/server.js`](backend/server.js)
- Angular rotaları: [`frontend/src/app/app.routes.ts`](frontend/src/app/app.routes.ts)
- Docker servisleri: [`docker-compose.yml`](docker-compose.yml)

## Admin hesaplarÄ± ve yetkilendirme

Sistemde `customer` ve `admin` temel hesap rolleridir. Admin hesaplarÄ± ayrÄ±ca
`owner`, `admin`, `editor` veya `support` yetki rolÃ¼ taÅŸÄ±r. `owner` tÃ¼m izinlere
sahiptir ve `/admin/yoneticiler` ekranÄ±ndan yeni admin oluÅŸturabilir, rol atayabilir,
parola sÄ±fÄ±rlayabilir veya hesabÄ± pasife alabilir. DiÄŸer roller yalnÄ±zca kendi
profilini ve parolasÄ±nÄ± deÄŸiÅŸtirebilir.

Parola deÄŸiÅŸikliÄŸinde mevcut parola doÄŸrulanÄ±r ve yeni parola en az 12 karakter
olmalÄ±dÄ±r. Son aktif `owner` hesabÄ±nÄ±n kapatÄ±lmasÄ± veya sahiplikten Ã§Ä±karÄ±lmasÄ±
backend tarafÄ±nda engellenir. Yetki kontrolÃ¼ API middleware'inde uygulanÄ±r; sadece
admin menÃ¼sÃ¼nÃ¼ gizlemek gÃ¼venlik mekanizmasÄ± deÄŸildir.
