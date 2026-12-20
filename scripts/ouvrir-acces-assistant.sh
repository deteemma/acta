#!/usr/bin/env bash
# Accès local à l'instance Hermes d'ACTA et à Ollama du serveur (ticket 11 de
# l'assistant ; avis d'orientation, ADR-0035).
#
# Usage : bash scripts/ouvrir-acces-assistant.sh [hôte-ssh] [port-hermes] [port-ollama]
#   hôte-ssh    : alias SSH du serveur (par défaut « vps »)
#   port-hermes : port du tunnel vers Hermes sur ce poste (par défaut 8642)
#   port-ollama : port du tunnel vers Ollama sur ce poste (par défaut 11434)
#
# Ouvre un tunnel SSH du poste vers les deux conteneurs, par l'hôte du serveur :
# aucun port n'est publié et ils restent sur leurs seuls réseaux (AS35). Le
# tunnel reste ouvert tant que la commande tourne, et se rouvre s'il est coupé
# (Ctrl+C pour le fermer). Dans le .env local : HERMES_URL=http://host.docker.internal:<port-hermes>,
# HERMES_API_KEY=<celle du serveur> et, pour essayer les avis d'orientation,
# OLLAMA_URL=http://host.docker.internal:<port-ollama>, puis redémarrer l'API
# (INSTALL.md, § 7.4).
set -euo pipefail

HOTE="${1:-vps}"
PORT="${2:-8642}"
PORT_OLLAMA="${3:-11434}"
cd "$(dirname "$0")/.."
APP="$(grep -E '^APP_NAME=' .env | tail -n1 | cut -d= -f2-)"
CONTENEUR="$APP-assistant-1"
RESEAU="${APP}_assistant"
RESEAU_MODELE="$APP-assistant-modele"

# Sous Git Bash, le ssh de Windows utilise l'agent qui détient la clé.
SSH=ssh
[ -x /c/Windows/System32/OpenSSH/ssh.exe ] && SSH=/c/Windows/System32/OpenSSH/ssh.exe

# Une connexion coupée est rouverte, en relisant l'adresse des deux conteneurs
# (elle change à chacun de leurs redémarrages), une par ligne. La pause entre
# deux essais ménage le pare-feu du serveur (connexions SSH limitées).
while :; do
  ADRESSES="$("$SSH" -o BatchMode=yes -o ConnectTimeout=15 "$HOTE" \
    "docker inspect --format '{{(index .NetworkSettings.Networks \"$RESEAU\").IPAddress}}' $CONTENEUR; \
     docker inspect --format '{{(index .NetworkSettings.Networks \"$RESEAU_MODELE\").IPAddress}}' ollama" | tr -d '\r' || true)"
  IP="$(sed -n 1p <<< "$ADRESSES")"
  IP_OLLAMA="$(sed -n 2p <<< "$ADRESSES")"
  if [[ "$IP" =~ ^[0-9.]+$ ]]; then
    echo "$(date +%H:%M:%S) Tunnel 127.0.0.1:$PORT → $CONTENEUR ($IP:8642) par $HOTE. Ctrl+C pour fermer."
    TUNNELS=(-L "127.0.0.1:$PORT:$IP:8642")
    if [[ "$IP_OLLAMA" =~ ^[0-9.]+$ ]]; then
      echo "$(date +%H:%M:%S) Tunnel 127.0.0.1:$PORT_OLLAMA → ollama ($IP_OLLAMA:11434)."
      TUNNELS+=(-L "127.0.0.1:$PORT_OLLAMA:$IP_OLLAMA:11434")
    else
      echo "$(date +%H:%M:%S) Adresse d'Ollama introuvable : pas d'avis d'orientation depuis ce poste." >&2
    fi
    "$SSH" -N -o BatchMode=yes -o ExitOnForwardFailure=yes -o ConnectTimeout=15 \
      -o ServerAliveInterval=30 -o ServerAliveCountMax=3 \
      "${TUNNELS[@]}" "$HOTE" || true
    echo "$(date +%H:%M:%S) Tunnel coupé : nouvel essai dans 20 s."
  else
    echo "$(date +%H:%M:%S) Adresse de $CONTENEUR introuvable (« $IP ») : nouvel essai dans 20 s." >&2
  fi
  sleep 20
done
