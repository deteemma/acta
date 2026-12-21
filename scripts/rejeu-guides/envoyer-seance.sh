#!/usr/bin/env bash
# Rejeu des guides (AO52) : envoie sortie/seance/requete.json au serveur, attend la réponse
# d'Ollama (un tour ou la conclusion, de 1 à 3 minutes) et l'écrit dans sortie/seance/reponse.json.
# Le dossier /tmp/rejeu-guides du serveur doit contenir appeler.mjs et lancer-serveur.sh.
set -euo pipefail
cd "$(dirname "$0")"
SSH=/c/Windows/System32/OpenSSH/ssh.exe
B=$(gzip -c sortie/seance/requete.json | base64 -w0)
if [ ${#B} -gt 24000 ]; then echo "requête trop longue pour un seul envoi (${#B})" >&2; exit 1; fi
"$SSH" -o BatchMode=yes vps "cd /tmp/rejeu-guides && rm -rf payloads res && mkdir payloads && echo '$B' | base64 -d | gunzip > payloads/seance.json && bash lancer-serveur.sh seance.json > /dev/null && cat res/seance.json" > sortie/seance/reponse.json
echo "réponse dans sortie/seance/reponse.json"
