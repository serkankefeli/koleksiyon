#!/bin/sh
set -eu

if [ "$#" -ne 1 ]; then
  echo "Kullanım: ./scripts/backup-db.sh /repo-disinda/yedek-klasoru" >&2
  exit 1
fi

mkdir -p "$1"
output_dir=$(cd "$1" && pwd)
timestamp=$(date -u +%Y%m%d-%H%M%S)
filename="koleksiyon-db-$timestamp.dump"
container_path="/tmp/$filename"
destination="$output_dir/$filename"

docker compose ps --status running db >/dev/null
docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom --file="$1"' sh "$container_path"
trap 'docker compose exec -T db rm -f "$container_path" >/dev/null 2>&1 || true' EXIT
docker cp "koleksiyon-db:$container_path" "$destination"
sha256sum "$destination" > "$destination.sha256"
echo "Yedek oluşturuldu: $destination"
