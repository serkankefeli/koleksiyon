param(
  [Parameter(Mandatory = $true)]
  [string]$BackupFile
)

$ErrorActionPreference = 'Stop'
$resolvedBackup = [System.IO.Path]::GetFullPath($BackupFile)
if (-not (Test-Path -LiteralPath $resolvedBackup -PathType Leaf)) { throw 'Yedek dosyası bulunamadı.' }

$directory = Split-Path -Parent $resolvedBackup
$filename = Split-Path -Leaf $resolvedBackup
$hashFile = "$resolvedBackup.sha256"
if (Test-Path -LiteralPath $hashFile) {
  $expected = ((Get-Content -LiteralPath $hashFile -Raw).Trim() -split '\s+')[0]
  $actual = (Get-FileHash -Algorithm SHA256 -LiteralPath $resolvedBackup).Hash
  if ($actual -ne $expected) { throw 'SHA256 doğrulaması başarısız. Yedek bozulmuş olabilir.' }
}

docker run --rm -v "${directory}:/backup:ro" postgres:16-alpine pg_restore --list "/backup/$filename" | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'pg_restore yedek içeriğini okuyamadı.' }
Write-Output "Yedek doğrulandı: $resolvedBackup"
