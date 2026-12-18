#!/usr/bin/env bash
# Ticket 12, exécuté sur le serveur, détaché de SSH (setsid nohup). Dossier : /tmp/essai-12
# (appeler.mjs, payloads/). Trois temps : réseau, contexte du modèle, réponse structurée.
# Journal : /tmp/essai-12/journal.txt ; réponses : /tmp/essai-12/res/.
cd /tmp/essai-12 || exit 1
IMAGE=$(docker inspect acta-api-1 --format '{{.Config.Image}}')
RESEAU=acta-assistant-modele
# Conteneur de l'image d'ACTA branché au seul réseau acta-assistant-modele, comme l'API (ADR-0035, point 6).
essai() { docker run --rm --network "$RESEAU" -v /tmp/essai-12:/d --entrypoint "$1" "$IMAGE" "${@:2}"; }
note() { echo "$(date -Is) $*" >> journal.txt; }
ps_ollama() { note "ollama ps : $(docker exec ollama ollama ps | tail -n +2 | tr -s ' ')"; }

note "image $IMAGE"
# 1. Réseau.
note "réseau : Ollama /api/tags -> $(essai wget -q -T 10 -O- http://ollama:11434/api/tags | head -c 200)"
note "réseau : https://example.com -> $(essai wget -q -T 8 -O /dev/null https://example.com 2>&1 | head -c 200; echo " code $?")"
note "réseau : http://1.1.1.1 -> $(essai wget -q -T 8 -O /dev/null http://1.1.1.1 2>&1 | head -c 200; echo " code $?")"
note "réseau : Postgres du socle (socle-postgres-1:5432) -> $(essai node -e "require('net').connect(5432,'socle-postgres-1').on('connect',()=>{console.log('joint');process.exit(0)}).on('error',e=>{console.log(e.code);process.exit(1)})" 2>&1)"

# 2. Contexte du modèle : appel direct (65 536), demande par Hermes, appel direct.
ps_ollama
direct() {
  echo '{"model":"batiai/gemma4-26b:iq4","stream":false,"think":false,"options":{"num_ctx":65536},"messages":[{"role":"user","content":"Répondez seulement : OK."}]}' > payloads/contexte.json
  essai node /d/appeler.mjs contexte.json
  note "appel direct : $(docker run --rm -v /tmp/essai-12:/d --entrypoint node "$IMAGE" -e "const r=require('/d/res/contexte.json');console.log('load_duration',(r.load_duration/1e9).toFixed(1),'s, total',(r.total_duration/1e9).toFixed(1),'s')")"
  ps_ollama
}
hermes() {
  local debut=$(date +%s)
  local rep=$(docker exec acta-assistant-1 sh -c 'curl -s -m 600 -H "Authorization: Bearer $API_SERVER_KEY" -H "Content-Type: application/json" http://127.0.0.1:8642/v1/chat/completions -d "{\"model\":\"hermes-agent\",\"messages\":[{\"role\":\"user\",\"content\":\"Répondez seulement : OK.\"}]}"' | head -c 300)
  note "demande par Hermes ($(( $(date +%s) - debut )) s) : $rep"
  ps_ollama
}
direct
hermes
direct
hermes
direct

# 3. Réponse structurée : les 40 requêtes, une à la fois.
rm -f payloads/contexte.json res/contexte.json
note "début des 40 requêtes"
essai node /d/appeler.mjs
ps_ollama
note "terminé"
