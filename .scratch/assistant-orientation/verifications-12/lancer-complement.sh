#!/usr/bin/env bash
# Ticket 12, essai complémentaire, sur le serveur (setsid nohup), dans /tmp/essai-12.
# 1. Contexte : quel contexte Ollama charge-t-il pour une demande par son interface /v1
#    (celle qu'emploie Hermes), avec ou sans options.num_ctx dans le corps ?
# 2. Variante « par thème » : 5 avis de l'initiative avancée (payloads 41 à 45).
cd /tmp/essai-12 || exit 1
IMAGE=$(docker inspect acta-api-1 --format '{{.Config.Image}}')
note() { echo "$(date -Is) $*" >> journal-complement.txt; }
ps_ollama() { note "ollama ps : $(docker exec ollama ollama ps | tail -n +2 | tr -s ' ')"; }
v1() {
  local debut=$(date +%s)
  docker exec acta-assistant-1 curl -s -m 300 http://ollama:11434/v1/chat/completions \
    -H 'Content-Type: application/json' -d "$1" > /dev/null
  note "$2 ($(( $(date +%s) - debut )) s)"
  ps_ollama
}
M='"model":"batiai/gemma4-26b:iq4","messages":[{"role":"user","content":"Répondez seulement : OK."}],"max_tokens":5'
ps_ollama
v1 "{$M}" "/v1 sans options"
v1 "{$M,\"options\":{\"num_ctx\":65536}}" "/v1 avec options.num_ctx=65536"
v1 "{$M,\"num_ctx\":65536}" "/v1 avec num_ctx=65536 à la racine"

note "début des requêtes 41 à 45"
docker run --rm --network acta-assistant-modele -v /tmp/essai-12:/d --entrypoint node "$IMAGE" /d/appeler.mjs \
  41-avis-avancee-theme-1.json 42-avis-avancee-theme-2.json 43-avis-avancee-theme-3.json 44-avis-avancee-theme-4.json 45-avis-avancee-theme-5.json
ps_ollama
note "terminé"
