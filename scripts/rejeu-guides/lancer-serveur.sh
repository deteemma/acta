#!/usr/bin/env bash
# Rejeu des guides (AO52), exécuté sur le serveur, détaché de SSH (setsid nohup). Dossier :
# /tmp/rejeu-guides (appeler.mjs, payloads/). Réponses : res/ ; journal : journal.txt.
# Initiatives fictives seulement ; dossier effacé après relevé.
cd /tmp/rejeu-guides || exit 1
IMAGE=$(docker inspect acta-api-1 --format '{{.Config.Image}}')
echo "$(date -Is) image $IMAGE" >> journal.txt
docker run --rm --network acta-assistant-modele -v /tmp/rejeu-guides:/d --entrypoint node "$IMAGE" /d/appeler.mjs "$@"
