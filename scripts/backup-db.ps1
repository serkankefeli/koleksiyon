param(
  [Parameter(Mandatory = $true)]
  [string]$OutputDirectory
)

$ErrorActionPreference = 'Stop'
$resolvedOutput = [System.IO.Path]::GetFullPath($OutputDirectory)
New-Item -ItemType Directory -Path $resolvedOutput -Force | Out-Null

$timestamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$filename = "koleksiyon-db-$timestamp.dump"
$containerPath = "/tmp/$filename"
$destination = Join-Path $resolvedOutput $filename

docker compose ps --status running db | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'PostgreSQL container çalışmıyor.' }

$dumpCommand = 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom --file=' + $containerPath
docker compose exec -T db sh -c $dumpCommand
if ($LASTEXITCODE -ne 0) { throw 'pg_dump başarısız oldu.' }

try {
  docker cp "koleksiyon-db:$containerPath" $destination
  if ($LASTEXITCODE -ne 0) { throw 'Yedek container dışına kopyalanamadı.' }
} finally {
  docker compose exec -T db rm -f $containerPath | Out-Null
}

$hash = Get-FileHash -Algorithm SHA256 -LiteralPath $destination
"$($hash.Hash)  $filename" | Set-Content -LiteralPath "$destination.sha256" -Encoding ascii
Write-Output "Yedek oluşturuldu: $destination"
Write-Output "SHA256: $($hash.Hash)"
