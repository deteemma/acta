# Copie un APK dans le dossier « Download » d'un téléphone branché en USB,
# en mode « Transfert de fichiers » (sans débogage USB ni adb).
# Usage (outil PowerShell) :
#   & scripts\copier-apk-telephone.ps1 -Apk <chemin de l'APK> [-Telephone <partie du nom>]
param(
  [Parameter(Mandatory = $true)][string]$Apk,
  [string]$Telephone = ''
)
$Apk = (Resolve-Path $Apk).Path
$name = Split-Path $Apk -Leaf
$shell = New-Object -ComObject Shell.Application
# 17 : « Ce PC », où Windows range les téléphones en transfert de fichiers.
$devices = $shell.NameSpace(17).Items() | Where-Object { $_.Type -notmatch 'disque|disk|lecteur|drive' -and $_.IsFolder }
if ($Telephone) { $devices = $devices | Where-Object { $_.Name -match $Telephone } }
$phone = $devices | Where-Object { $_.GetFolder.Items() | Where-Object { $_.GetFolder.Items() | Where-Object { $_.Name -eq 'Download' } } } | Select-Object -First 1
# Messages sans accents : PowerShell 5.1 lit ce fichier (UTF-8 sans BOM) en ANSI.
if (-not $phone) { Write-Output "Aucun telephone en transfert de fichiers (USB branche, mode Transfert de fichiers ?)."; exit 1 }
$storage = $phone.GetFolder.Items() | Where-Object { $_.GetFolder.Items() | Where-Object { $_.Name -eq 'Download' } } | Select-Object -First 1
$download = $storage.GetFolder.Items() | Where-Object { $_.Name -eq 'Download' } | Select-Object -First 1
Write-Output "Copie vers $($phone.Name) > $($storage.Name) > Download\$name"
# Option 16 : répondre « Oui » à un éventuel remplacement.
$download.GetFolder.CopyHere($Apk, 16)
for ($i = 0; $i -lt 150; $i++) {
  Start-Sleep -Seconds 2
  if ($download.GetFolder.Items() | Where-Object { $_.Name -eq $name -or $_.Name -eq [IO.Path]::GetFileNameWithoutExtension($name) }) {
    Write-Output "Copie terminee."
    exit 0
  }
}
Write-Output "Copie non confirmee au bout de 5 minutes."
exit 1
