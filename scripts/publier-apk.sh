#!/usr/bin/env bash
# Dépose l'APK construit par scripts/construire-apk.sh et son numéro sur le
# serveur (HL30, ADR-0031, décision 4) : dossier apk/ de l'installation, hors
# de l'image et conservé d'un déploiement à l'autre. L'APK y est servi à
# https://<serveur ACTA>/mobile/acta.apk ; version.txt donne son numéro.
#
# Usage : bash scripts/publier-apk.sh <hôte ssh> <application> <version>
#   <hôte ssh>    : hôte du serveur, tel que ssh le connaît (ex. vps)
#   <application> : dossier de l'application dans $APPLICATIONS_DIR du serveur
#                   (par défaut /opt/applications)
#   <version>     : numéro gravé dans l'APK (X.Y.Z), celui de deployer.sh
# $SSH choisit le client ssh (sur le poste Windows, celui de Windows, INSTALL.md).
set -euo pipefail

[ $# -eq 3 ] || { sed -n '2,13p' "$0" | sed 's/^# \{0,1\}//'; exit 1; }
HOTE="$1"
APPLICATION="$2"
VERSION="$3"
SSH="${SSH:-ssh}"
RACINE="$(cd "$(dirname "$0")/.." && pwd)"
APK="$RACINE/mobile/android/app/build/outputs/apk/release/app-release.apk"

[[ "$VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "Version invalide : attendu X.Y.Z (ex. 1.6.0)." >&2; exit 1; }
[[ "$APPLICATION" =~ ^[A-Za-z0-9_-]+$ ]] || { echo "Nom d'application invalide : $APPLICATION" >&2; exit 1; }
[ -f "$APK" ] || { echo "APK introuvable : $APK (scripts/construire-apk.sh)." >&2; exit 1; }
# L'APK doit être celui des BA, et de cette version : identifiant et numéro relus dans l'APK.
# shellcheck source=apk-identite.sh
. "$RACINE/scripts/apk-identite.sh"
IDENTITE="$(identite_apk "$APK")"
[ "$IDENTITE" = "$PACKAGE_BA $VERSION" ] || {
  echo "L'APK construit est « $IDENTITE », pas « $PACKAGE_BA $VERSION » : rien n'est publié." >&2
  exit 1
}

EMPREINTE="$(sha256sum "$APK" | cut -d' ' -f1)"
DOSSIER="\${APPLICATIONS_DIR:-/opt/applications}/$APPLICATION/apk"
echo "== Dépôt de l'APK $VERSION sur $HOTE ($(du -h "$APK" | cut -f1))"
# Base64 : l'entrée binaire de ssh.exe sous Git Bash corrompt les données.
# L'APK remplace l'ancien d'un coup (mv), puis le numéro : jamais de numéro sans son APK.
base64 -w0 "$APK" | "$SSH" -o BatchMode=yes "$HOTE" "set -e
  mkdir -p $DOSSIER
  base64 -d > $DOSSIER/acta.apk.part
  [ \"\$(sha256sum $DOSSIER/acta.apk.part | cut -d' ' -f1)\" = $EMPREINTE ] || { echo 'APK altéré pendant le transfert.' >&2; exit 1; }
  mv $DOSSIER/acta.apk.part $DOSSIER/acta.apk
  echo $VERSION > $DOSSIER/version.txt.part
  mv $DOSSIER/version.txt.part $DOSSIER/version.txt
  echo \"• \$(cat $DOSSIER/version.txt) publié dans $DOSSIER\""
