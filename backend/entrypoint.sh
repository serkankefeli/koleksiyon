#!/bin/sh
# PostgreSQL bağlantısı hazır olduğunda migration + admin bootstrap çalıştır, sonra sunucuyu başlat

# İmajla gelen varsayılan dosyaları kalıcı uploads alanına kopyala; var olanlara dokunma.
# Not: BusyBox'ta "cp -rn kaynak/. hedef/" hedef klasör zaten varsa hiçbir şey
# kopyalamaz, bu yüzden dosyalar tek tek kontrol edilir.
if [ -d /app/uploads-defaults ]; then
  copied=0
  cd /app/uploads-defaults
  find . -type f | while IFS= read -r file; do
    target="/app/uploads/${file#./}"
    if [ ! -e "$target" ]; then
      mkdir -p "$(dirname "$target")" && cp "$file" "$target" && copied=$((copied + 1))
      echo "$copied" > /tmp/uploads-copied
    fi
  done
  cd /app
  echo "[entrypoint] Varsayılan medya dosyaları: $(cat /tmp/uploads-copied 2>/dev/null || echo 0) yeni dosya kopyalandı."
fi

echo "[entrypoint] Veritabanı migration başlatılıyor..."
node /app/migrations/001_migrate.js

if [ $? -ne 0 ]; then
  echo "[entrypoint] HATA: Migration başarısız oldu!"
  exit 1
fi

echo "[entrypoint] Migration tamamlandı. Sunucu başlatılıyor..."
exec node server.js
