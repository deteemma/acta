#!/usr/bin/env bash
# Faux Ollama en local, pour essayer les avis d'orientation et les séances de
# questionnement sans le vrai modèle (outil Bash, application démarrée).
#
#   bash scripts/faux-ollama.sh demarrer [comportement] [secondes]
#   bash scripts/faux-ollama.sh avis <code de l'initiative>
#   bash scripts/faux-ollama.sh arreter
#
# Comportements : normal, conclure, lent (secondes, 60 par défaut), muet, refus,
# coupe, injoignable ; décrits dans scripts/faux-ollama/serveur.mjs. Relancer
# « demarrer » en change, sans redémarrer l'API.
#
# Le .env n'est jamais modifié : l'adresse passe par l'environnement de la commande.
# Le passage de nuit est bloqué pendant ce temps : aucun avis n'est remplacé, sauf
# celui de l'initiative donnée à « avis ». « arreter » remet l'API et la base en
# l'état ; l'avis d'essai et les séances d'essai restent dans l'initiative.
# Un docker compose up lancé entre-temps retire l'adresse : relancer « demarrer ».
set -euo pipefail
export MSYS_NO_PATHCONV=1
cd "$(dirname "$0")/.."

valeur() { grep -E "^$1=" .env | tail -n1 | cut -d= -f2- | tr -d '\r' || true; }
APP="$(valeur APP_NAME)"
CONTENEUR="$APP-faux-ollama"
ADRESSE="http://$CONTENEUR:11434"

# Jamais en production : ni sur le serveur, ni par le contexte Docker « vps ».
case "$(valeur PUBLIC_URL)" in
  *.localhost | *.localhost:* | *.localhost/*) ;;
  *) echo "Réservé à l'application locale (PUBLIC_URL en .localhost)." >&2; exit 1 ;;
esac
case "$(docker context inspect --format '{{.Endpoints.docker.Host}}')" in
  ssh://* | tcp://*) echo "Le contexte Docker actif n'est pas celui de ce poste : docker context use desktop-linux" >&2; exit 1 ;;
esac

api() { docker compose ps -q api; }
adresse_actuelle() { docker inspect --format '{{range .Config.Env}}{{println .}}{{end}}' "$(api)" | sed -n 's/^OLLAMA_URL=//p'; }
etiquette() { docker inspect --format "{{index .Config.Labels \"$1\"}}" "$CONTENEUR"; }
existe() { docker container inspect "$CONTENEUR" >/dev/null 2>&1; }

# Recrée l'API seulement si l'adresse change, et attend qu'elle réponde.
regler_api() {
  local journal
  if ! journal="$(OLLAMA_URL="$1" docker compose up -d --no-deps --no-build --wait --wait-timeout 90 api 2>&1)"; then
    echo "$journal" >&2
    echo "L'API n'a pas redémarré." >&2
    return 1
  fi
}

base() {
  docker compose --progress quiet run --rm --no-deps -T -v "$(pwd)/scripts/faux-ollama:/faux-ollama:ro" \
    -e OWNER_URL="$(valeur MIGRATIONS_DATABASE_URL)" api node /faux-ollama/base.mjs "$@" </dev/null
}

demarrer() {
  local comportement="${1:-normal}" secondes="${2:-60}" initiale nuit fuseau
  case "$comportement" in
    normal | conclure | lent | muet | refus | coupe | injoignable) ;;
    *) echo "Comportement inconnu : $comportement" >&2; exit 2 ;;
  esac
  [[ "$secondes" =~ ^[0-9]+$ ]] || { echo "Nombre de secondes attendu : $secondes" >&2; exit 2; }
  [ -n "$(api)" ] || { echo "L'application n'est pas démarrée." >&2; exit 1; }

  if existe; then
    initiale="$(etiquette acta.adresse-initiale)"
    nuit="$(etiquette acta.nuit-ajoutee)"
    if [ "$(etiquette acta.jour)" != "$(date +%F)" ]; then
      echo "Un faux Ollama d'un autre jour est resté : bash scripts/faux-ollama.sh arreter, puis recommencer." >&2
      exit 1
    fi
  else
    initiale="$(adresse_actuelle)"
    nuit="$(base preparer)"
    nuit="${nuit##*nuit=}"
  fi

  fuseau="$(valeur APP_TIMEZONE)"
  docker rm -f "$CONTENEUR" >/dev/null 2>&1 || true
  # Étiquettes de Compose héritées de l'image : vidées, sinon il passerait pour le service des migrations.
  docker run -d --name "$CONTENEUR" --network "$APP-assistant-modele" --memory 128m \
    --label com.docker.compose.project= --label com.docker.compose.service= \
    --label "acta.adresse-initiale=$initiale" --label "acta.nuit-ajoutee=$nuit" --label "acta.jour=$(date +%F)" \
    -e TZ="${fuseau:-Europe/Zurich}" -v "$(pwd)/scripts/faux-ollama:/faux-ollama:ro" \
    "$(docker inspect --format '{{.Config.Image}}' "$(api)")" \
    node /faux-ollama/serveur.mjs "$comportement" "$secondes" >/dev/null
  regler_api "$ADRESSE"
  echo "Faux Ollama en marche ($comportement), jusqu'à minuit au plus. Pour finir : bash scripts/faux-ollama.sh arreter"
}

arreter() {
  existe || { echo "Le faux Ollama n'est pas en marche."; return 0; }
  local initiale nuit
  initiale="$(etiquette acta.adresse-initiale)"
  nuit="$(etiquette acta.nuit-ajoutee)"
  # Le conteneur porte l'état de départ : il part en dernier, pour pouvoir recommencer.
  regler_api "$initiale"
  base nettoyer "${nuit:--}" "$([ -z "$initiale" ] && echo oui || echo non)"
  docker rm -f "$CONTENEUR" >/dev/null
  [ -n "$initiale" ] || initiale="aucune"
  echo "Faux Ollama arrêté. Adresse d'Ollama de l'API, comme au départ : $initiale."
}

case "${1:-}" in
  demarrer) shift; demarrer "$@" ;;
  avis)
    [ $# -eq 2 ] || { echo "Usage : scripts/faux-ollama.sh avis <code>" >&2; exit 2; }
    existe && [ "$(adresse_actuelle)" = "$ADRESSE" ] || { echo "Démarrer d'abord : bash scripts/faux-ollama.sh demarrer" >&2; exit 1; }
    base avis "$2"
    ;;
  arreter) arreter ;;
  *) echo "Usage : scripts/faux-ollama.sh demarrer [comportement] [secondes] | avis <code> | arreter" >&2; exit 2 ;;
esac
