# koleksiyon.me

Tesbih, el yapımı tablo ve hobi ürünleri satan e-ticaret sitesi. Node.js/Express + PostgreSQL backend, Angular frontend ve iyzico ödeme entegrasyonu.

Sistemin tüm katmanlarını, veri modelini ve çalışma akışlarını anlatan teknik
dokümantasyon için [SISTEM_MIMARISI.md](SISTEM_MIMARISI.md) dosyasına bakın.

## Proje yapısı

```
backend/    Node.js + Express API (port 4000)
frontend/   Angular storefront + müşteri hesabı + admin paneli (dev port 5173)
```

## Yerel geliştirme

Gereksinim: Node.js 20+, PostgreSQL 16 (veya `docker compose up db` ile sadece veritabanını ayağa kaldırın).

```bash
# Backend
cd backend
cp .env.example .env
# backend/.env içindeki DATABASE_URL, JWT_SECRET ve admin bilgilerini düzenleyin
npm install
npm run migrate   # şema + ilk admin hesabını oluşturur
npm run dev        # http://localhost:4000

# Frontend (ayrı terminalde)
cd frontend
npm install
npm run dev         # http://localhost:5173
```

Admin paneli: `http://localhost:5173/admin/login` — `.env`'deki `ADMIN_EMAIL`/`ADMIN_PASSWORD` ile giriş yapın.

Mevcut admin parolası unutulduysa parolayı terminalde etkileşimli olarak sıfırlayın;
parolayı kaynak dosyasına veya Git'e yazmayın:

```bash
cd backend
npm run admin:reset-password
```

## Özellikler

- Kategori ağacı (3 seviyeye kadar)
- Ürün + varyant (malzeme/renk/boy vb.) + çoklu görsel yönetimi
- Misafir checkout (hesap gerekmez), sipariş takibi (sipariş no + e-posta)
- iyzico ile kalıcı ödeme oturumu, güvenli callback, iptal ve kalem bazlı iade
- Geliştirme ortamında API anahtarı yoksa demo ödeme; üretimde anahtarsız ödeme kabul edilmez
- Müşteri hesabı, adres defteri, sipariş geçmişi, favoriler ve iade talepleri
- Kupon, ürün yorumu, stok gelince e-posta bildirimi ve blog
- Google Shopping / Trendyol XML ürün beslemeleri
- Admin paneli: ürün, kategori, sipariş, iade, stok bildirimi, kupon, yorum, blog ve site ayarları

## Medya depolama

Geliştirmede `MEDIA_STORAGE_DRIVER=local` kullanılır ve eski `/uploads/...`
adresleri çalışmaya devam eder. Production için Cloudflare R2 veya S3 uyumlu bir
object storage önerilir. Bu durumda dosyalar object storage'a yazılır, veritabanı
yalnızca kalıcı medya URL'sini saklar ve ziyaretçilere özel medya domaini/CDN
üzerinden sunulur.

R2 örnek değişkenleri `.env.example` dosyasındadır. `MEDIA_BASE_URL` için
`https://media.koleksiyon.me` gibi size ait bir HTTPS adresi kullanılmalıdır.
`npm run preflight`, seçilen depolama sürücüsünün zorunlu ayarlarını da doğrular.

## Kontroller

```bash
cd backend
npm test

cd ../frontend
npm run build
```

`main` branch'ine gönderimde GitHub Actions bu kontrolleri geçmeden production deploy başlatmaz.

## Operasyon ve yedekleme

Yayına çıkmadan önce backend klasöründe `npm run preflight` çalıştırın. Bu kontrol
veritabanı erişimini, gerekli tabloları, production HTTPS adresini ve ödeme
yapılandırmasını doğrular. `/api/health` yalnızca process canlılığını,
`/api/ready` ise uygulamanın trafik almaya hazır olup olmadığını gösterir.

Admin panelindeki **Operasyon Kayıtları** ekranı admin yazma işlemlerini ve son
sunucu hatalarını request ID ile gösterir. İstek gövdeleri, parolalar ve tokenlar
audit kaydına alınmaz.

PostgreSQL yedeği repo dışındaki bir klasöre alınmalıdır:

```powershell
.\scripts\backup-db.ps1 -OutputDirectory D:\koleksiyon-yedekleri
.\scripts\verify-backup.ps1 -BackupFile D:\koleksiyon-yedekleri\koleksiyon-db-TARIH.dump
```

Linux sunucuda eşdeğer `backup-db.sh` ve `verify-backup.sh` araçları
kullanılabilir. Yedeğin yalnızca oluşturulması yeterli değildir; SHA256 ve
`pg_restore --list` doğrulaması düzenli olarak çalıştırılmalıdır.

## Deploy

Bkz. [DEPLOY.md](DEPLOY.md).
