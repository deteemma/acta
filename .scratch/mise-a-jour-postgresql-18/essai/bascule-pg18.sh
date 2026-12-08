#!/usr/bin/env bash
# Bascule du socle de PostgreSQL 17 vers 18.7 (ticket 01), sur le PC ou en
# production. À lancer depuis le dossier du socle, dont compose.yaml est déjà
# passé à postgres:18.7-alpine et au volume postgres18-data.
# L'ancien volume (socle_postgres-data) n'est pas touché : retour arrière
# possible en remettant l'image 17.12 et ce volume dans compose.yaml.
#
# Usage : bash bascule-pg18.sh <fichier de sauvegarde .sql>
set -euo pipefail
export MSYS_NO_PATHCONV=1

SAUVEGARDE="${1:?fichier de sauvegarde manquant}"
TRAVAIL="$(dirname "$SAUVEGARDE")/comptages-pg18"
IMAGE18=postgres:18.7-alpine
mkdir -p "$TRAVAIL"

grep -q "image: $IMAGE18" compose.yaml || { echo "compose.yaml n'est pas en 18.7 : arrêt." >&2; exit 1; }
VERSION_AVANT=$(docker compose exec -T postgres psql -U postgres -Atc "SHOW server_version")
case "$VERSION_AVANT" in 17.*) ;; *) echo "Serveur en $VERSION_AVANT, pas en 17 : arrêt." >&2; exit 1;; esac
PGPW="$(grep -E '^POSTGRES_PASSWORD=' .env | head -1 | cut -d= -f2- | tr -d '"\r')"

COMPTAGE="SELECT table_schema||'.'||table_name, (xpath('/row/c/text()', query_to_xml(format('SELECT count(*) AS c FROM %I.%I', table_schema, table_name), false, true, '')))[1]::text FROM information_schema.tables WHERE table_type='BASE TABLE' AND table_schema NOT IN ('pg_catalog','information_schema') ORDER BY 1"
compter() { # $1 = suffixe des fichiers
  for b in $(docker compose exec -T postgres psql -U postgres -Atc "SELECT datname FROM pg_database WHERE NOT datistemplate ORDER BY 1"); do
    docker compose exec -T postgres psql -U postgres -d "$b" -Atc "$COMPTAGE" > "$TRAVAIL/$b-$1.txt"
  done
}

echo "== 1. Arrêt des applications et de Keycloak ($(date +%T))"
APPLIS=$(docker ps --filter network=socle --format '{{.Names}} {{.Label "com.docker.compose.project"}}' | awk '$2 != "socle" {print $1}')
echo "Conteneurs d'application arrêtés : $APPLIS"
[ -z "$APPLIS" ] || docker stop $APPLIS >/dev/null
docker compose stop keycloak

echo "== 2. Comptage et sauvegarde complète (serveur $VERSION_AVANT, client 18.7)"
compter 17
docker run --rm --network socle -e PGPASSWORD="$PGPW" $IMAGE18 \
  pg_dumpall -h postgres -U postgres > "$SAUVEGARDE"
[ -s "$SAUVEGARDE" ] || { echo "Sauvegarde vide : arrêt, on relance tout." >&2; docker compose up -d; [ -z "$APPLIS" ] || docker start $APPLIS; exit 1; }
echo "Sauvegarde : $SAUVEGARDE ($(du -h "$SAUVEGARDE" | cut -f1))"

echo "== 3. PostgreSQL 18.7 sur le volume neuf"
docker compose up -d --no-deps postgres
until [ "$(docker inspect -f '{{.State.Health.Status}}' socle-postgres-1)" = healthy ]; do sleep 2; done
docker compose exec -T postgres psql -U postgres -Atc "SELECT version(); SHOW data_directory"

echo "== 4. Réimport"
docker compose exec -T postgres psql -U postgres -q -v ON_ERROR_STOP=0 < "$SAUVEGARDE" > "$TRAVAIL/reimport.log" 2>&1 || true
grep -i "error" "$TRAVAIL/reimport.log" || echo "(aucune erreur)"

echo "== 5. Comparaison table par table"
compter 18
ecart=0
for f in "$TRAVAIL"/*-17.txt; do
  b=$(basename "$f" -17.txt)
  if diff -q "$f" "$TRAVAIL/$b-18.txt" >/dev/null 2>&1; then
    echo "$b : identique ($(wc -l < "$f") tables, $(awk -F'|' '{s+=$2} END {print s+0}' "$f") lignes)"
  else
    echo "$b : ÉCART"; ecart=1
  fi
done
if [ "$ecart" = 1 ]; then
  echo "ÉCART : Keycloak et les applications restent arrêtés. Retour arrière à décider." >&2
  exit 1
fi

echo "== 6. Redémarrage de Keycloak et des applications"
docker compose up -d
for i in $(seq 1 90); do
  docker compose logs keycloak --since 3m 2>&1 | grep -q "started in" && break
  sleep 2
done
docker compose logs keycloak --since 3m 2>&1 | grep -E "started in|ERROR" | head -5
[ -z "$APPLIS" ] || docker start $APPLIS >/dev/null
sleep 15
docker ps --filter network=socle --format '{{.Names}} {{.Image}} {{.Status}}'
echo "== Bascule terminée ($(date +%T))"
