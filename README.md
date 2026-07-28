# koleksiyon.me

Tesbih (doğal taş, el yapımı) satışı yapan e-ticaret sitesi. Node.js/Express + PostgreSQL backend, React + Vite frontend, iyzico ödeme entegrasyonu.

## Proje yapısı

```
backend/    Node.js + Express API (port 4000)
frontend/   React + Vite storefront + admin panel (dev port 5173)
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

## Kontroller

```bash
cd backend
npm test

cd ../frontend
npm run build
```

`main` branch'ine gönderimde GitHub Actions bu kontrolleri geçmeden production deploy başlatmaz.

## Deploy

Bkz. [DEPLOY.md](DEPLOY.md).
