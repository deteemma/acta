#!/usr/bin/env bash
# Essai de Hermes Agent v1.0.0 avant mise à jour (ADR-0022 « À surveiller », ADR-0023 « À surveiller »).
# Sur le serveur, dans /tmp/hermes-essai-v1, à l'écart de la production :
# instance d'essai montée comme le service « assistant » d'acta (mémoire vive,
# configuration d'acta en lecture seule, réseau interne sans Internet), et relais
# qui consigne tout ce que Hermes envoie au modèle.
# Usage : bash essai-v1.sh tout | nettoyer
set -u
D=/tmp/hermes-essai-v1
cd "$D"
IMAGE=nousresearch/hermes-agent@sha256:f990faa486dcc365a8ac2e7751059926aab05c20780c3d13c802895a913a0eb7
# Le relais tourne sur l'image actuelle (aiohttp présent, vérifié au ticket 10).
IMAGE_RELAIS=nousresearch/hermes-agent@sha256:ef0650d523ee1b5ab32c779acabc446d9936869a9932591553688a62bcf0c42f
MODELE=batiai/gemma4-26b:iq4
H=essai-v1-hermes
R=essai-v1-relais
N=essai-v1-interne

api() { # api MÉTHODE CHEMIN [fichier-corps] [en-tête supplémentaire]
  if [ $# -ge 3 ] && [ -n "$3" ]; then
    docker exec -i $H curl -s -w '\nHTTP %{http_code}\n' -X "$1" -H "Authorization: Bearer $(cat cle)" \
      -H 'Content-Type: application/json' ${4:+-H "$4"} --data-binary @- "http://localhost:8642$2" < "$3"
  else
    docker exec $H curl -s -w '\nHTTP %{http_code}\n' -X "$1" -H "Authorization: Bearer $(cat cle)" "http://localhost:8642$2"
  fi
}

attendre_run() { # attendre_run ID FICHIER
  local debut=$(date +%s)
  while :; do
    sleep 5
    api GET "/v1/runs/$1" > "$2"
    grep -q -E '"status": *"(started|queued|running|stopping)"' "$2" || break
    [ $(( $(date +%s) - debut )) -gt 900 ] && { echo "délai dépassé"; break; }
  done
  echo "durée $(( $(date +%s) - debut )) s"
}

id_run() { sed -n 's/.*"run_id": *"\([^"]*\)".*/\1/p' "$1" | head -1; }

case "$1" in
tout)
  echo "=== 0. Préparation $(date -Is)"
  docker pull -q "$IMAGE"
  docker network create --internal $N
  docker network connect $N ollama
  mkdir -p journal && chmod 777 journal
  head -c 60 /dev/urandom | base64 | tr -dc A-Za-z0-9 | head -c 40 > cle && chmod 600 cle
  docker run -d --name $R --network $N --memory 256m \
    -v "$D/relais.py:/relais.py:ro" -v "$D/journal:/journal" \
    --entrypoint /opt/hermes/.venv/bin/python "$IMAGE_RELAIS" /relais.py
  # Même montage que compose.yaml (service assistant), adresse du modèle = relais.
  docker run -d --name $H --network $N --memory 2g \
    -e API_SERVER_ENABLED=true -e API_SERVER_HOST=0.0.0.0 -e "API_SERVER_KEY=$(cat cle)" \
    -e OLLAMA_URL=http://$R:11434 -e "OLLAMA_MODEL=$MODELE" \
    --tmpfs /opt/data:size=512m -v "$D/config.yaml:/opt/data/config.yaml:ro" \
    "$IMAGE" gateway run
  debut=$(date +%s)
  for i in $(seq 1 60); do
    if docker exec $H curl -sf http://localhost:8642/health > /dev/null 2>&1; then echo "prêt après $(( $(date +%s) - debut )) s"; break; fi
    sleep 5
  done

  echo "=== 1. Version, montages, volumes anonymes"
  docker exec $H sh -c 'hermes --version 2>/dev/null || /opt/hermes/.venv/bin/hermes --version' 2>&1 | head -3
  docker inspect -f '{{range .Mounts}}{{.Type}} {{.Source}} -> {{.Destination}}{{"\n"}}{{end}}' $H
  docker image inspect -f 'VOLUME déclarés : {{json .Config.Volumes}}' "$IMAGE"

  echo "=== 2. Journal de démarrage (avertissements, erreurs, plugins, réseau)"
  docker logs $H 2>&1 | grep -i -E "warn|error|fail|plugin|install|config|migrat|denied|read-only" | cut -c1-300 | head -40

  echo "=== 3. Jeux d'outils et plugins"
  api GET /v1/toolsets | head -c 3000; echo
  docker exec $H sh -c 'ls -la /opt/data; ls /opt/data/plugins 2>/dev/null; hermes plugins list 2>&1 | head -30' 2>&1 | head -60

  echo "=== 4. Demande type d'acta (sans réflexion, avec modèle et clé d'idempotence)"
  api POST /v1/runs corps-rapide.json "Idempotency-Key: essai-v1-cle-1" > run1.json; cat run1.json
  id1=$(id_run run1.json); echo "run_id=$id1"
  echo "--- même clé d'idempotence renvoyée :"
  api POST /v1/runs corps-rapide.json "Idempotency-Key: essai-v1-cle-1" > run1bis.json; cat run1bis.json
  attendre_run "$id1" run1-fin.json
  head -c 2500 run1-fin.json; echo

  echo "=== 5. Demande avec réflexion"
  api POST /v1/runs corps-reflexion.json "Idempotency-Key: essai-v1-cle-2" > run2.json; cat run2.json
  id2=$(id_run run2.json)
  attendre_run "$id2" run2-fin.json
  head -c 1500 run2-fin.json; echo

  echo "=== 6. Arrêt d'un travail (route utilisée par acta)"
  api POST /v1/runs corps-rapide2.json "Idempotency-Key: essai-v1-cle-3" > run3.json; id3=$(id_run run3.json)
  sleep 3; api POST "/v1/runs/$id3/stop"; sleep 5; api GET "/v1/runs/$id3" | head -c 400; echo

  echo "=== 7. Ce que Hermes a envoyé au modèle (relais)"
  cat journal/index.txt
  for f in journal/*-requete.txt; do
    printf '%s : tools=%s, longueur=%s o, model=%s, think=%s\n' "$f" \
      "$(grep -c '"tools"' "$f")" "$(wc -c < "$f")" \
      "$(grep -o '"model": *"[^"]*"' "$f" | head -1)" \
      "$(grep -o -E '"(think|reasoning_effort|enable_thinking)"[^,}]*' "$f" | head -2 | tr '\n' ' ')"
  done
  echo "--- prompt système de la première requête (début) :"
  f1=$(ls journal/*-requete.txt | head -1)
  tail -n +2 "$f1" | docker run --rm -i --entrypoint /opt/hermes/.venv/bin/python "$IMAGE_RELAIS" -c '
import json,sys
d=json.load(sys.stdin)
for m in d.get("messages",[]):
    c=m.get("content")
    c=c if isinstance(c,str) else json.dumps(c,ensure_ascii=False)
    print("[%s] %d car. :" % (m.get("role"), len(c)))
    print(c[:4000]); print("...")
print("clés de la requête :", sorted(d.keys()))
'

  echo "=== 8. Le texte de la demande dans les journaux ?"
  docker exec $H sh -c 'ls -la /opt/data/logs 2>/dev/null; grep -rl "MARQUEUR7Q" /opt/data/logs 2>/dev/null' ; echo "(fin liste logs)"
  echo "docker logs : $(docker logs $H 2>&1 | grep -c MARQUEUR7Q) ligne(s) avec le marqueur"

  echo "=== 9. Suppression des sessions"
  for s in acta-essai-v1-a acta-essai-v1-b acta-essai-v1-c; do
    echo "== $s avant : $(api GET "/api/sessions/$s" | head -c 200 | tr '\n' ' ')"
    echo "== DELETE : $(api DELETE "/api/sessions/$s" | tr '\n' ' ')"
    echo "== après : $(api GET "/api/sessions/$s" | head -c 200 | tr '\n' ' ')"
  done
  echo "--- marqueur encore dans /opt/data après suppression :"
  docker exec $H sh -c 'grep -rl "MARQUEUR7Q" /opt/data 2>/dev/null' ; echo "(fin)"

  echo "=== 10. Écritures hors de /opt/data (docker diff)"
  docker diff $H | grep -v -E '^[ACD] /opt/data' | head -60
  echo "--- marqueur hors de /opt/data :"
  docker exec $H sh -c 'grep -rl "MARQUEUR7Q" /tmp /opt/hermes /root /home 2>/dev/null | head' ; echo "(fin)"

  echo "=== 11. Mémoire utilisée"
  docker stats --no-stream --format '{{.Name}} {{.MemUsage}}' $H
  docker exec $H df -h /opt/data
  echo "=== fin $(date -Is)"
  ;;
nettoyer)
  docker rm -f $H $R || true
  docker network disconnect $N ollama || true
  docker network rm $N || true
  ;;
esac
