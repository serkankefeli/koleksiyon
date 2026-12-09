#!/bin/sh
set -eu

if [ "$#" -ne 1 ] || [ ! -f "$1" ]; then
  echo "Kullanım: ./scripts/verify-backup.sh /yedek/koleksiyon-db.dump" >&2
  exit 1
fi

backup=$(cd "$(dirname "$1")" && pwd)/$(basename "$1")
directory=$(dirname "$backup")
filename=$(basename "$backup")

if [ -f "$backup.sha256" ]; then
  (cd "$directory" && sha256sum -c "$filename.sha256")
fi
docker run --rm -v "$directory:/backup:ro" postgres:16-alpine pg_restore --list "/backup/$filename" >/dev/null
echo "Yedek doğrulandı: $backup"
