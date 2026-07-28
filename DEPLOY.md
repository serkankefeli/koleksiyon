# koleksiyon.me — Deploy Rehberi

FestB2B ile aynı sunucuda (`46.224.58.194`), tamamen ayrı bir Docker Compose stack olarak çalışır.

## İlk kurulum (sunucuda, bir kez)

```bash
cd /root
git clone <bu-reponun-git-url'si> koleksiyon
cd koleksiyon
cp .env.example .env
nano .env   # JWT_SECRET, POSTGRES_PASSWORD, ADMIN_PASSWORD değerlerini değiştirin
docker compose up -d --build
```

İlk build 3-5 dakika sürebilir. `docker compose ps` ile servislerin `healthy` olduğunu kontrol edin.

- `http://46.224.58.194:8081` üzerinden (DNS/SSL öncesi) erişilebilir olmalı.
- Admin girişi: `.env`'de belirlediğiniz `ADMIN_EMAIL` / `ADMIN_PASSWORD` ile `/admin/login`.

## Domain + SSL

1. Cloudflare DNS'te `koleksiyon.me` ve `www` A kayıtlarını `46.224.58.194`'e yönlendirin (kullanıcı kendisi yapar).
2. Sunucuda host nginx'e yeni bir server bloğu ekleyin:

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

3. `certbot --nginx -d koleksiyon.me -d www.koleksiyon.me` çalıştırın.

## Otomatik deploy (GitHub Actions)

`.github/workflows/deploy.yml` main branch'e push'ta otomatik devreye girer:

1. GitHub reponuzda **Settings → Secrets and variables → Actions** altına şu secret'ları ekleyin: `SSH_HOST`, `SSH_USER`, `SSH_PRIVATE_KEY` (FestB2B'de kullandığınız sunucu bilgileriyle aynı olabilir, ama secret'lar repo'ya özeldir — yeniden eklemeniz gerekir).
2. Bundan sonra `git push origin main` yeterlidir; sunucuda `git pull` + değişen servisin `docker compose build --no-cache` + `docker compose up -d` otomatik çalışır.

## Güncelleme (manuel, gerekirse)

```bash
cd /root/koleksiyon
git pull && docker compose up -d --build
```

## Yedekleme

```bash
docker run --rm -v koleksiyon_pgdata:/data -v $(pwd):/backup alpine \
  tar czf /backup/koleksiyon_pgdata_$(date +%Y%m%d).tar.gz -C /data .
```

## İyzico canlıya geçiş

`.env`'de `IYZICO_MODE=production`, gerçek `IYZICO_API_KEY`/`IYZICO_SECRET_KEY` girin (veya admin panelinden Ayarlar üzerinden). Bu adımlar iyzico ile üye işyeri sözleşmesi/KYC süreci gerektirir — kullanıcının kendisi tamamlamalıdır.
