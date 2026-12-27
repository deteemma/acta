# 02: Tunnel de l'assistant local signalé quand il est fermé

**What to build:** Sur le PC, quand l'assistant est injoignable parce que le tunnel SSH vers le serveur n'est pas ouvert, le journal de l'API le dit clairement et donne la commande qui l'ouvre. Le compte rendu de fin de ticket rappelle d'ouvrir le tunnel quand la validation passe par l'assistant.

**Blocked by:** —

**Status:** done (validé par la responsable fonctionnelle le 27.12.2026)

Origine : rétrospective du chantier des thèmes, 12.12.2026 (piste 5). Pendant la validation du ticket 16, la responsable a vu « Assistant momentanément indisponible : votre demande partira dès son retour. ». Sur le PC, ACTA emprunte l'assistant du serveur par un tunnel (`scripts/ouvrir-acces-assistant.sh`). Ce tunnel était fermé, et le journal de l'API répétait seulement « assistant injoignable : fetch failed » (`api/src/assistant/assistant-worker.service.ts`, ligne 184).

- [x] Quand l'adresse de l'assistant désigne le poste lui-même (`host.docker.internal`), le message du journal indique que le tunnel est sans doute fermé et donne la commande `bash scripts/ouvrir-acces-assistant.sh`.
- [x] En production (`HERMES_URL=http://assistant:8642`), le message reste celui d'aujourd'hui : rien n'y parle de tunnel.
- [x] Le texte vu par l'utilisateur dans l'application ne change pas (règle AS38 inchangée) : seul le journal technique est concerné.
- [x] Consigne de fin de ticket : quand le ticket touche à l'assistant, le compte rendu demande à la responsable d'ouvrir le tunnel avant de valider sur acta.localhost. Emplacement de la consigne à choisir avec la responsable (note de mémoire « reconstruire Docker avant validation », ou ligne dans un document du dépôt).

## Points à trancher

- Faut-il autoriser l'agent à ouvrir lui-même le tunnel ? Le mode automatique l'a refusé le 12.12.2026, parce que la commande ouvre une connexion SSH vers la production. Cela demande une règle d'autorisation limitée à ce seul script. C'est la décision de la responsable : sans elle, le ticket s'en tient au message et au rappel.
- Où écrire la consigne de fin de ticket (dernière case ci-dessus) ?

**Tranché par la responsable fonctionnelle le 27.12.2026 :**
- Oui, l'agent ouvre lui-même le tunnel : règle limitée à la commande exacte `bash scripts/ouvrir-acces-assistant.sh`, dans `.claude/settings.local.json` (propre à ce poste, hors du dépôt).
- La consigne est dans la note de mémoire « reconstruire Docker avant validation » : l'agent ouvre le tunnel, le dit dans son compte rendu, et l'arrête après la validation.

## Compte rendu (27.12.2026)

Le message est ajouté aux trois avertissements du journal : demande à l'assistant, avis d'orientation et tour de séance (ces deux derniers passent par le même tunnel, vers Ollama).
