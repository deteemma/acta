#!/usr/bin/env bash
# Joue les tests de permissions avec, puis sans adresse d'Ollama (AO4), et remet
# l'API dans son état de départ, même après un échec ou Ctrl+C. Le .env n'est pas
# modifié (outil Bash, application démarrée).
# Le faux Ollama est « injoignable » : les tests écrivent eux-mêmes les réponses de
# l'assistant, et un vrai tour de réponse les devancerait.
set -uo pipefail
cd "$(dirname "$0")/.."

CONTENEUR="$(grep -E '^APP_NAME=' .env | tail -n1 | cut -d= -f2- | tr -d '\r')-faux-ollama"
if docker container inspect "$CONTENEUR" >/dev/null 2>&1; then
  echo "Un faux Ollama est déjà en marche : bash scripts/faux-ollama.sh arreter, puis recommencer." >&2
  exit 1
fi

JOURNAUX="$(mktemp -d)"
echec=0
remettre() {
  trap - EXIT INT TERM
  bash scripts/faux-ollama.sh arreter || { echo "✘ Remise en l'état échouée : relancer bash scripts/faux-ollama.sh arreter" >&2; exit 1; }
  [ "$echec" -eq 0 ] && rm -rf "$JOURNAUX"
  exit "$echec"
}
trap remettre EXIT
trap 'echec=130; exit' INT TERM

# passage <avec|sans> : joue les tests ; vérifie que l'API a bien l'état voulu.
passage() {
  local journal="$JOURNAUX/$1.log" sans=0 code=0
  bash scripts/tester-roles.sh >"$journal" 2>&1 || code=$?
  grep -q "✔ sans assistant ou sans adresse d’Ollama" "$journal" && sans=1
  if [ "$1" = avec ] && [ $sans -eq 1 ]; then
    echo "✘ $1 adresse d'Ollama : l'orientation n'est pas proposée (HERMES_URL ou HERMES_API_KEY vide ?)"
    echec=1
  elif [ "$1" = sans ] && [ $sans -eq 0 ]; then
    echo "✘ $1 adresse d'Ollama : les contrôles « sans adresse » n'ont pas été joués"
    echec=1
  fi
  if [ $code -eq 0 ]; then
    echo "✔ $1 adresse d'Ollama : $(grep -c '  ✔ ' "$journal") contrôles passés"
  else
    echo "✘ $1 adresse d'Ollama (journal : $journal)"
    tail -20 "$journal"
    echec=1
  fi
}

bash scripts/faux-ollama.sh demarrer injoignable || { echec=1; exit; }
passage avec
# Le faux Ollama reste jusqu'à la fin : il porte l'état de départ de l'API.
if OLLAMA_URL='' docker compose up -d --no-deps --no-build --wait --wait-timeout 90 api >"$JOURNAUX/api.log" 2>&1; then
  passage sans
else
  cat "$JOURNAUX/api.log"
  echec=1
fi
