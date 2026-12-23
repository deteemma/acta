#!/usr/bin/env bash
# Réinitialisation des données et des comptes d'acta et de mesuratemporis (23.12.2026).
set -euo pipefail
etape() { echo; echo "===== $(date +%T) $*"; }
psql_socle() { docker exec -i socle-postgres-1 psql -v ON_ERROR_STOP=1 -U postgres -q "$@"; }
K="docker exec socle-keycloak-1 /opt/keycloak/bin/kcadm.sh"

etape "Connexion kcadm"
P=$( (grep -E '^KC_BOOTSTRAP_ADMIN_PASSWORD=|^KEYCLOAK_ADMIN_PASSWORD=' /opt/socle/.env || true) | head -1 | cut -d= -f2-)
U=$( (grep -E '^KC_BOOTSTRAP_ADMIN_USERNAME=|^KEYCLOAK_ADMIN=' /opt/socle/.env || true) | head -1 | cut -d= -f2-)
[ -n "$P" ] || { echo "mot de passe d'administration Keycloak introuvable" >&2; exit 1; }
$K config credentials --server http://localhost:8080 --realm master --user "${U:-admin}" --password "$P" >/dev/null

releve() {
  echo "-- acta.app_settings"; psql_socle -d acta -Atc "select * from app_settings"
  echo "-- acta installation_setting / identity_provider_setting (lignes)"; psql_socle -d acta -Atc "select (select count(*) from installation_setting), (select count(*) from identity_provider_setting)"
  echo "-- mesuratemporis.identity_provider_setting"; psql_socle -d mesuratemporis -Atc "select alias, enabled from identity_provider_setting"
  for r in acta mesuratemporis; do echo "-- fournisseurs Keycloak $r"; $K get identity-provider/instances -r $r --fields alias,enabled,config.clientId --format csv --noquotes; done
}
etape "Relevé des réglages AVANT"; releve

etape "Arrêt des applications"
(cd /opt/applications/acta && docker compose stop api assistant)
(cd /opt/applications/mesuratemporis && docker compose stop api)

for BASE in acta mesuratemporis; do
  etape "Recréation de la base $BASE"
  psql_socle -d postgres <<SQL
DROP DATABASE ${BASE} WITH (FORCE);
CREATE DATABASE ${BASE} OWNER ${BASE}_owner;
REVOKE ALL ON DATABASE ${BASE} FROM PUBLIC;
GRANT CONNECT ON DATABASE ${BASE} TO ${BASE}_app;
\connect ${BASE}
ALTER DEFAULT PRIVILEGES FOR ROLE ${BASE}_owner IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO ${BASE}_app;
ALTER DEFAULT PRIVILEGES FOR ROLE ${BASE}_owner IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO ${BASE}_app;
SQL
  if [ "$(psql_socle -d postgres -tAc "SELECT 1 FROM pg_roles WHERE rolname = '${BASE}_powersync'")" = "1" ]; then
    echo "rôle ${BASE}_powersync présent : droits reposés"
    psql_socle -d postgres <<SQL
GRANT CONNECT ON DATABASE ${BASE} TO ${BASE}_powersync;
\connect ${BASE}
ALTER DEFAULT PRIVILEGES FOR ROLE ${BASE}_owner IN SCHEMA public
  GRANT SELECT ON TABLES TO ${BASE}_powersync;
SQL
  fi
  etape "Migrations de $BASE"
  (cd /opt/applications/$BASE && docker compose run --rm migrations < /dev/null)
done

for r in acta mesuratemporis; do
  etape "Comptes Keycloak du realm $r"
  for id in $($K get users -r $r --fields id,username --format csv --noquotes | grep -v ',service-account-' | cut -d, -f1); do
    echo "suppression $($K get users/$id -r $r --fields username --format csv --noquotes)"
    $K delete users/$id -r $r
  done
  $K create users -r $r -s username=admin -s enabled=true
  $K set-password -r $r --username admin --new-password admin --temporary
  $K add-roles -r $r --uusername admin --rolename administrateur
  $K get users -r $r --fields username,enabled,requiredActions --format csv --noquotes
  $K get users -r $r -q username=admin --fields id --format csv --noquotes | head -1 | xargs -I{} $K get users/{}/role-mappings/realm -r $r --fields name --format csv --noquotes
done

etape "Suppression des anciennes sauvegardes"
rm -fv /opt/applications/acta/sauvegardes/*.dump /opt/applications/mesuratemporis/sauvegardes/*.dump

attendre() {
  local d=$1 s=$2
  for _ in $(seq 1 40); do
    E="$(docker inspect --format '{{.State.Health.Status}}' "$(cd $d && docker compose ps -q $s)" 2>/dev/null || true)"
    [ "$E" = healthy ] && { echo "$s ($d) : healthy"; return 0; }
    sleep 3
  done
  echo "$s ($d) : état ${E:-inconnu}"; return 1
}
etape "Démarrage"
(cd /opt/applications/mesuratemporis && docker compose up -d --force-recreate api)
(cd /opt/applications/acta && docker compose up -d --force-recreate api assistant)
attendre /opt/applications/mesuratemporis api || true
attendre /opt/applications/acta api || true
attendre /opt/applications/acta assistant || true

etape "Relevé des réglages APRÈS"; releve
etape "Contrôles"
psql_socle -d acta -Atc "select 'acta migrations='||(select count(*) from schema_migration)||' babok_task='||(select count(*) from babok_task)||' page_template='||(select count(*) from page_template)||' ticket_status='||(select count(*) from ticket_status)||' app_user='||(select count(*) from app_user)||' initiative='||(select count(*) from initiative)||' ticket='||(select count(*) from ticket)||' assistant_request='||(select count(*) from assistant_request)"
psql_socle -d mesuratemporis -Atc "select 'mesuratemporis migrations='||(select count(*) from schema_migration)||' app_user='||(select count(*) from app_user)||' project='||(select count(*) from project)||' time_entry='||(select count(*) from time_entry)"
docker ps --format '{{.Names}}\t{{.Status}}' | grep -E 'acta|mesura|caddy|keycloak|postgres'
etape "RÉINITIALISATION TERMINÉE"
