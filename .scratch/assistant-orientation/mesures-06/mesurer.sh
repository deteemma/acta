#!/usr/bin/env bash
# Mesure du ticket 06, exécutée sur le serveur, détachée de SSH, une requête à la
# fois. Les requêtes passent par le conteneur hermes-agent, qui joint Ollama.
# Résultats : /tmp/mesure-06/res-*.json ; durées : /tmp/mesure-06/journal.txt.
cd /tmp/mesure-06 || exit 1
demander() { docker exec -i hermes-agent curl -s --max-time 5400 http://ollama:11434/api/chat -d @-; }
for n in [0-9]*.json; do
  debut=$(date +%s)
  demander < "$n" > "res-$n"
  echo "$n $(($(date +%s) - debut)) s, fini à $(date +%H:%M:%S)" >> journal.txt
done
# Modèle rechargé avec le contexte qu'il avait avant la mesure (131072).
debut=$(date +%s)
echo '{"model":"batiai/gemma4-26b:iq4","messages":[],"stream":false,"keep_alive":-1,"options":{"num_ctx":131072}}' | demander > res-remise.json
echo "remise du contexte $(($(date +%s) - debut)) s" >> journal.txt
echo fin >> journal.txt
