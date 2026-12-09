# koleksiyon.me — Deploy Rehberi

Uygulama, diğer projelerden bağımsız bir Docker Compose stack olarak çalışır.

## İlk kurulum

```bash
cd /root
git clone https://github.com/serkankefeli/koleksiyon.git
cd koleksiyon
cp .env.example .env
nano .env
docker compose config --quiet
docker compose up -d --build
docker compose exec backend npm run preflight
```

`.env` içinde en az şu değerleri üretime uygun şekilde ayarlayın:

- Güçlü ve benzersiz `JWT_SECRET`, `POSTGRES_PASSWORD` ve `ADMIN_PASSWORD`
- `SITE_URL=https://koleksiyon.me`
- Gerçek `IYZICO_API_KEY` ve `IYZICO_SECRET_KEY`
- Tahmin edilemez, uzun bir `SHIPPING_WEBHOOK_SECRET`
- Kullanılacaksa SMTP ve Netgsm bilgileri

Production medya kurulumu için R2 bucket oluşturup özel medya domainini bağlayın
ve aşağıdaki değerleri girin:

```env
MEDIA_STORAGE_DRIVER=r2
MEDIA_BASE_URL=https://media.koleksiyon.me
MEDIA_S3_ENDPOINT=https://CLOUDFLARE_ACCOUNT_ID.r2.cloudflarestorage.com
MEDIA_S3_REGION=auto
MEDIA_S3_BUCKET=koleksiyon-media
MEDIA_S3_ACCESS_KEY_ID=...
MEDIA_S3_SECRET_ACCESS_KEY=...
MEDIA_S3_FORCE_PATH_STYLE=false
```

Bucket erişim anahtarını yalnızca bu bucket üzerinde nesne okuma/yazma/silme
yetkisiyle sınırlandırın. `media.koleksiyon.me` üzerinde CDN cache etkin olmalıdır.
Eski `/uploads/...` kayıtları geçiş sırasında çalışmaya devam eder; yerel volume'u,
dosyalar object storage'a taşınana kadar kaldırmayın.

`docker compose ps` çıktısında servislerin `healthy` olduğunu kontrol edin.
`/api/health` process canlılığını, `/api/ready` ise veritabanı ve zorunlu üretim
ayarları dahil trafik hazırlığını gösterir.

Admin parolası unutulursa backend konteynerinde etkileşimli sıfırlama çalıştırılabilir:

```bash
docker compose exec backend npm run admin:reset-password
```

## Domain ve SSL

1. `koleksiyon.me` ve `www` A kayıtlarını sunucu IP adresine yönlendirin.
2. Host nginx üzerinde frontend portuna proxy tanımlayın:

   ```nginx
   server {
       listen 80;
       server_name koleksiyon.me www.koleksiyon.me;

       location / {
           proxy_pass http://localhost:8081;
           proxy_set_header Host $host;
           proxy_set_header X-Real-IP $remote_addr;
           proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
           proxy_set_header X-Forwarded-Proto $scheme;
       }
   }
   ```

3. `certbot --nginx -d koleksiyon.me -d www.koleksiyon.me` ile sertifikayı kurun.

## Sürüm güncelleme

Güncellemeden önce doğrulanmış bir veritabanı yedeği alın:

```bash
cd /root/koleksiyon
./scripts/backup-db.sh /root/koleksiyon-yedekleri
./scripts/verify-backup.sh /root/koleksiyon-yedekleri/koleksiyon-db-TARIH.dump
git pull --ff-only
docker compose build
docker compose up -d
docker compose exec backend npm run preflight
docker compose ps
```

Ardından ana sayfa, admin girişi, sepet, ödeme başlatma ve sipariş görüntüleme
akışlarını kısa bir smoke test ile kontrol edin. Admin panelindeki **Operasyon
Kayıtları** ekranında yeni bir sunucu hatası oluşmadığını doğrulayın.

## Geri dönüş

Sorunlu sürümde önce uygulama kodunu son çalışan commit'e döndürüp image'ları
yeniden oluşturun. Şema uyumsuzluğu varsa yalnızca önceden doğrulanmış yedeği,
bakım penceresinde ve mevcut veritabanının ayrıca yedeğini aldıktan sonra geri
yükleyin. Yedek geri yükleme veri kaybına yol açabileceği için otomatik yapılmaz.

## GitHub Actions

`.github/workflows/ci.yml` her push ve pull request'te backend testlerini ve
frontend production build'ini çalıştırır. Deploy ancak bu kontroller geçtikten
sonra yapılmalıdır. Sunucuya otomatik dağıtım ayrıca tanımlanmadıysa manuel
güncelleme adımlarını kullanın.

## İyzico canlıya geçiş

`IYZICO_MODE=production` ve gerçek API anahtarları zorunludur. İyzico üye işyeri
sözleşmesi/KYC süreci ayrıca tamamlanmalıdır; eksik anahtarlarda readiness kontrolü
üretimde bilinçli olarak başarısız olur.
