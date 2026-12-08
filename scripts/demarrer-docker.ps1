# Demarre ACTA en local : lance Docker Desktop s'il est arrete, attend qu'il
# reponde, puis reconstruit et demarre les conteneurs (docker compose up -d --build).
# Usage (outil PowerShell) : & scripts\demarrer-docker.ps1
# Messages sans accents : PowerShell 5.1 lit ce fichier (UTF-8 sans BOM) en ANSI.
# Pas de $ErrorActionPreference = 'Stop' : en 5.1, la sortie d'erreur de docker
# deviendrait une erreur bloquante.
Set-Location (Split-Path $PSScriptRoot)

docker info *> $null
if ($LASTEXITCODE -ne 0) {
  # docker.exe est dans <Docker Desktop>\resources\bin ; Docker Desktop.exe, deux
  # dossiers plus haut (installation par utilisateur ou dans Program Files).
  $bin = Split-Path (Get-Command docker).Source
  $desktop = Join-Path (Split-Path (Split-Path $bin)) 'Docker Desktop.exe'
  if (-not (Test-Path -LiteralPath $desktop)) { Write-Output "Docker Desktop introuvable : $desktop"; exit 1 }
  Write-Output "Docker Desktop arrete : lancement de $desktop"
  Start-Process -FilePath $desktop
  $limite = (Get-Date).AddMinutes(3)
  do {
    Start-Sleep -Seconds 3
    docker info *> $null
  } until ($LASTEXITCODE -eq 0 -or (Get-Date) -gt $limite)
  if ($LASTEXITCODE -ne 0) { Write-Output "Docker ne repond toujours pas apres 3 minutes."; exit 1 }
}

$journal = Join-Path $env:TEMP 'acta-docker-build.log'
docker compose up -d --build *> $journal
$code = $LASTEXITCODE
Get-Content $journal -Tail 8
if ($code -ne 0) { Write-Output "Echec de docker compose (journal complet : $journal)" }
exit $code
