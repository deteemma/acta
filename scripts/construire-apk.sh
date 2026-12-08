#!/usr/bin/env bash
# Construit l'APK des BA, signé, sur le poste Windows, sans compte Expo ni EAS
# (spécification hors-ligne HL30, HL32 ; ADR-0031). Voir INSTALL.md, « APK du mobile ».
#
# Usage :
#   bash scripts/construire-apk.sh --creer-cle   une seule fois : crée la clé de signature
#   bash scripts/construire-apk.sh <version>     construit l'APK X.Y.Z (numéro de deployer.sh)
#
# Clé de signature hors du dépôt : $ACTA_CLE_DIR (par défaut ~/.acta-mobile),
# fichiers acta-release.p12 et signature.properties (mot de passe et alias).
# Serveur visé : le serveur de production seul (HL29).
# L'APK sort dans mobile/android/app/build/outputs/apk/release/app-release.apk,
# puis s'essaie sur l'émulateur du poste (scripts/essayer-apk-emulateur.sh).
set -euo pipefail

# Le seul serveur que vise l'APK des BA (HL29).
API_URL='https://acta.socle-eagtasq.fr'
CLE_DIR="${ACTA_CLE_DIR:-$HOME/.acta-mobile}"
CLE="$CLE_DIR/acta-release.p12"
PROPRIETES="$CLE_DIR/signature.properties"
RACINE="$(cd "$(dirname "$0")/.." && pwd)"
# shellcheck source=apk-identite.sh
. "$RACINE/scripts/apk-identite.sh"

[ $# -eq 1 ] || { sed -n '2,13p' "$0" | sed 's/^# \{0,1\}//'; exit 1; }

outil_java() { echo "${JAVA_HOME:?JAVA_HOME absent (mobile/AGENTS.md)}/bin/$1"; }

if [ "$1" = "--creer-cle" ]; then
  [ ! -e "$CLE" ] || { echo "La clé existe déjà : $CLE. Ne jamais la remplacer (INSTALL.md)." >&2; exit 1; }
  mkdir -p "$CLE_DIR"
  MOT_DE_PASSE="$(openssl rand -base64 24 | tr -d '/+=')"
  # PKCS12 : un seul mot de passe pour le magasin et la clé. 10 000 jours, soit plus de 27 ans.
  "$(outil_java keytool)" -genkeypair -noprompt -storetype PKCS12 \
    -keystore "$(chemin_natif "$CLE")" -storepass "$MOT_DE_PASSE" \
    -alias acta -keyalg RSA -keysize 4096 -validity 10000 \
    -dname "CN=ACTA, O=socle-eagtasq.fr"
  printf 'storePassword=%s\nkeyAlias=acta\n' "$MOT_DE_PASSE" > "$PROPRIETES"
  chmod 600 "$CLE" "$PROPRIETES"
  echo "Clé créée : $CLE"
  echo "Mot de passe et alias : $PROPRIETES"
  echo "À sauvegarder aussitôt dans le gestionnaire de mots de passe (INSTALL.md, « Clé de signature »)."
  exit 0
fi

VERSION="$1"
[[ "$VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "Version invalide : attendu X.Y.Z (ex. 1.6.0)." >&2; exit 1; }
[ -f "$CLE" ] && [ -f "$PROPRIETES" ] || {
  echo "Clé de signature introuvable dans $CLE_DIR : la restaurer depuis la sauvegarde (INSTALL.md)." >&2
  exit 1
}
propriete() {
  grep -E "^$1=" "$PROPRIETES" | cut -d= -f2- | grep . ||
    { echo "$1 manque dans $PROPRIETES : le restaurer depuis la sauvegarde (INSTALL.md)." >&2; return 1; }
}
MOT_DE_PASSE="$(propriete storePassword)"
ALIAS="$(propriete keyAlias)"

export APP_VARIANT=production EXPO_PUBLIC_APP_VERSION="$VERSION" EXPO_PUBLIC_API_URL="$API_URL"

echo "== Projet Android de l'APK $VERSION (serveur $API_URL)"
# Un serveur adb lancé depuis mobile/android verrouille ce dossier, que prebuild efface.
adb kill-server > /dev/null 2>&1 || true
cd "$RACINE/mobile"
CI=1 npx expo prebuild --platform android --clean --no-install

# L'identifiant de l'APK des BA est définitif (HL32) : jamais celui d'ACTA dev.
IDENTIFIANT="$(sed -n "s/^ *applicationId ['\"]\(.*\)['\"]/\1/p" android/app/build.gradle)"
if [ "$IDENTIFIANT" != "$PACKAGE_BA" ]; then
  echo "Identifiant obtenu « $IDENTIFIANT » au lieu de « $PACKAGE_BA » : construction arrêtée." >&2
  exit 1
fi

echo "== Construction signée (plusieurs minutes)"
cd android
./gradlew assembleRelease --console=plain \
  -Pandroid.injected.signing.store.file="$(chemin_natif "$CLE")" \
  -Pandroid.injected.signing.store.password="$MOT_DE_PASSE" \
  -Pandroid.injected.signing.key.alias="$ALIAS" \
  -Pandroid.injected.signing.key.password="$MOT_DE_PASSE"
# Le démon Gradle garde sa mémoire après la construction (voir essayer-apk-emulateur.sh).
./gradlew --stop --console=plain > /dev/null 2>&1 || true

APK="$RACINE/mobile/android/app/build/outputs/apk/release/app-release.apk"
[ -f "$APK" ] || { echo "APK introuvable : $APK" >&2; exit 1; }

echo "== Vérification de l'identifiant, du numéro et de la signature"
IDENTITE="$(identite_apk "$APK")"
[ "$IDENTITE" = "$PACKAGE_BA $VERSION" ] || { echo "APK « $IDENTITE » au lieu de « $PACKAGE_BA $VERSION »." >&2; exit 1; }
EMPREINTE_APK="$("$(outil_android apksigner)" verify --print-certs "$(chemin_natif "$APK")" |
  sed -n 's/.*certificate SHA-256 digest: //p' | head -n1 | tr -d '\r')"
EMPREINTE_CLE="$("$(outil_java keytool)" -list -v -storetype PKCS12 -keystore "$(chemin_natif "$CLE")" \
  -storepass "$MOT_DE_PASSE" -alias "$ALIAS" | sed -n 's/^.*SHA256: //p' | tr -d ':\r' | tr 'A-F' 'a-f')"
if [ -z "$EMPREINTE_APK" ] || [ "$EMPREINTE_APK" != "$EMPREINTE_CLE" ]; then
  echo "L'APK n'est pas signé par la clé d'ACTA ($EMPREINTE_APK / $EMPREINTE_CLE)." >&2
  exit 1
fi

echo "• APK $VERSION signé, $PACKAGE_BA : $APK"

# Jamais d'APK remis sans l'avoir vu démarrer (rétrospective du hors-ligne mobile).
bash "$RACINE/scripts/essayer-apk-emulateur.sh" "$APK" "$PACKAGE_BA"
echo "• Pour revenir à ACTA dev : cd mobile && npx expo prebuild --platform android --clean (mobile/AGENTS.md)"
