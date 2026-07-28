#!/bin/sh
# PostgreSQL bağlantısı hazır olduğunda migration + admin bootstrap çalıştır, sonra sunucuyu başlat

if [ -d /app/uploads-defaults ]; then
  cp -rn /app/uploads-defaults/. /app/uploads/ 2>/dev/null || true
fi

echo "[entrypoint] Veritabanı migration başlatılıyor..."
node /app/migrations/001_migrate.js

if [ $? -ne 0 ]; then
  echo "[entrypoint] HATA: Migration başarısız oldu!"
  exit 1
fi

echo "[entrypoint] Migration tamamlandı. Sunucu başlatılıyor..."
exec node server.js
