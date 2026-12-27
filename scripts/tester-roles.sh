#!/usr/bin/env bash
# Vérifie les permissions de bout en bout (API + RLS) sur l'application démarrée.
# Usage : scripts/tester-roles.sh   (depuis la racine du dépôt, application démarrée)
set -euo pipefail
export MSYS_NO_PATHCONV=1
cd "$(dirname "$0")/.."

APP_NAME="$(grep -E '^APP_NAME=' .env | cut -d= -f2-)"
# Compte propriétaire : nettoyage des Demandes d’accès de test (section 36) et
# remise du réglage des Fournisseurs de connexion (section 37) et des Réglages
# d'installation (section 38).
MIGRATIONS_DATABASE_URL="$(grep -E '^MIGRATIONS_DATABASE_URL=' .env | cut -d= -f2-)"

# DATABASE_URL, OIDC_JWKS_URL et KEYCLOAK_ADMIN_CLIENT_SECRET sont déjà fournis
# au service « api » par .env.
docker compose run --rm --no-deps \
  -v "$(pwd)/scripts:/scripts:ro" \
  -v "$(pwd)/api/src/db/schema.ts:/schema.ts:ro" \
  -e APP_NAME="$APP_NAME" \
  -e MIGRATIONS_DATABASE_URL="$MIGRATIONS_DATABASE_URL" \
  api node /scripts/tester-roles.mjs
