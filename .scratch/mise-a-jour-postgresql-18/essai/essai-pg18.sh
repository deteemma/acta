#!/usr/bin/env bash
# Essai isolé du passage de PostgreSQL 17.12 à 18.7, sur le PC.
# Copie toutes les bases du socle local (pg_dumpall en version 18) dans un
# conteneur PostgreSQL 18.7 à part (volume et réseau propres), compare le
# nombre de lignes table par table, puis démarre Keycloak 26.8.2 sur la copie.
# Le socle local n'est que lu. Tout ce qui est créé (conteneurs, volume,
# réseau, copie des bases) est supprimé à la fin.
#
# Usage : bash essai-pg18.sh <dossier de travail hors du dépôt>
set -euo pipefail
export MSYS_NO_PATHCONV=1

TRAVAIL="${1:?dossier de travail manquant}"
SOCLE_ENV="$(dirname "$0")/../../../../socle/.env"
IMAGE18=postgres:18.7-alpine
KEYCLOAK=quay.io/keycloak/keycloak:26.8.2
mkdir -p "$TRAVAIL"
COPIE="$TRAVAIL/copie-socle.sql"

lire() { grep -E "^$1=" "$SOCLE_ENV" | head -1 | cut -d= -f2- | tr -d '"\r'; }
PGPW="$(lire POSTGRES_PASSWORD)"
KCPW="$(lire KEYCLOAK_DB_PASSWORD)"

nettoyer() {
  docker rm -f essai-pg18 essai-pg18-keycloak >/dev/null 2>&1 || true
  docker volume rm essai-pg18-data >/dev/null 2>&1 || true
  docker network rm essai-pg18 >/dev/null 2>&1 || true
  rm -f "$COPIE"
}
trap nettoyer EXIT
nettoyer

# Le volume neuf est préparé comme en production : postgres/initdb du socle
# crée la base keycloak avant le réimport.

# Comptage exact des lignes de chaque table d'une base.
COMPTAGE="SELECT table_schema||'.'||table_name, (xpath('/row/c/text()', query_to_xml(format('SELECT count(*) AS c FROM %I.%I', table_schema, table_name), false, true, '')))[1]::text FROM information_schema.tables WHERE table_type='BASE TABLE' AND table_schema NOT IN ('pg_catalog','information_schema') ORDER BY 1"

echo "== 1. Copie des bases du socle local (17.12) avec pg_dumpall 18.7"
debut=$(date +%s)
docker run --rm --network socle -e PGPASSWORD="$PGPW" $IMAGE18 \
  pg_dumpall -h postgres -U postgres > "$COPIE"
echo "Copie : $(du -h "$COPIE" | cut -f1) en $(( $(date +%s) - debut )) s"

echo "== 2. PostgreSQL 18.7 d'essai (volume monté sur /var/lib/postgresql)"
docker network create essai-pg18 >/dev/null
docker volume create essai-pg18-data >/dev/null
docker run -d --name essai-pg18 --network essai-pg18 \
  -e POSTGRES_USER=postgres -e POSTGRES_PASSWORD="$PGPW" -e KEYCLOAK_DB_PASSWORD="$KCPW" \
  -v essai-pg18-data:/var/lib/postgresql --shm-size 256m -m 1g \
  -v "$(cd "$(dirname "$SOCLE_ENV")" && pwd -W)/postgres/initdb:/docker-entrypoint-initdb.d:ro" \
  $IMAGE18 postgres -c wal_level=logical -c max_wal_senders=10 \
  -c max_replication_slots=10 -c shared_buffers=256MB -c max_connections=100 >/dev/null
until docker exec essai-pg18 pg_isready -U postgres -q 2>/dev/null; do sleep 1; done
sleep 3
docker exec essai-pg18 psql -U postgres -Atc "SELECT version(); SHOW data_directory; SHOW data_checksums"

echo "== 3. Réimport"
debut=$(date +%s)
docker exec -i essai-pg18 psql -U postgres -q -v ON_ERROR_STOP=0 -f - < "$COPIE" \
  > "$TRAVAIL/reimport.log" 2>&1 || true
echo "Réimport en $(( $(date +%s) - debut )) s ; erreurs :"
grep -i "error" "$TRAVAIL/reimport.log" || echo "(aucune)"

echo "== 4. Comparaison des lignes, base par base"
BASES=$(docker exec socle-postgres-1 psql -U postgres -Atc "SELECT datname FROM pg_database WHERE NOT datistemplate ORDER BY 1")
ecart=0
for b in $BASES; do
  docker exec socle-postgres-1 psql -U postgres -d "$b" -Atc "$COMPTAGE" > "$TRAVAIL/$b-17.txt"
  docker exec essai-pg18 psql -U postgres -d "$b" -Atc "$COMPTAGE" > "$TRAVAIL/$b-18.txt"
  tables=$(wc -l < "$TRAVAIL/$b-17.txt")
  lignes=$(awk -F'|' '{s+=$2} END {print s+0}' "$TRAVAIL/$b-17.txt")
  if diff -q "$TRAVAIL/$b-17.txt" "$TRAVAIL/$b-18.txt" >/dev/null; then
    echo "$b : identique ($tables tables, $lignes lignes)"
  else
    echo "$b : ÉCART"; diff "$TRAVAIL/$b-17.txt" "$TRAVAIL/$b-18.txt" | head -10; ecart=1
  fi
done
docker exec essai-pg18 psql -U postgres -Atc "SELECT rolname, left(rolpassword,13) FROM pg_authid WHERE rolpassword IS NOT NULL ORDER BY 1"

echo "== 5. Keycloak 26.8.2 sur la copie"
docker run -d --name essai-pg18-keycloak --network essai-pg18 \
  -e KC_DB=postgres -e KC_DB_URL=jdbc:postgresql://essai-pg18:5432/keycloak \
  -e KC_DB_USERNAME=keycloak -e KC_DB_PASSWORD="$KCPW" \
  $KEYCLOAK start-dev >/dev/null
for i in $(seq 1 90); do
  docker logs essai-pg18-keycloak 2>&1 | grep -q "started in" && break
  sleep 2
done
docker logs essai-pg18-keycloak 2>&1 | grep -E "started in|ERROR|Database|PostgreSQL" | head -10
docker exec essai-pg18 psql -U postgres -d keycloak -Atc "SELECT 'realms : '||string_agg(name, ', ' ORDER BY name) FROM realm"

echo "== Fin (écart = $ecart)"
