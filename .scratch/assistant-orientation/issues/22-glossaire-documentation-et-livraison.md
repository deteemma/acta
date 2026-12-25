# 22: Glossaire, documentation et livraison

**What to build:** Mettre à jour le glossaire et la documentation d'installation, mettre en service les guides validés au ticket 13, puis déployer la version 1.9.0 en production.

**Blocked by:** 13 — Première version des deux guides et des deux initiatives fictives ; 21 — Administration : réglages de nuit et chiffres

**Status:** ready-for-agent

Règles : [spécification](../spec.md), « Mises à jour de la documentation », « Cas limites » (procédures existantes), AO59.

- [x] `CONTEXT.md` : « Assistant », « Demande à l'assistant », « Guide de l'assistant », « Passage de nuit », « Avis de l'assistant », comme le prévoit la spécification.
- [x] `INSTALL.md`, « Assistant » : brancher l'API au réseau `assistant-modele`, `OLLAMA_URL` donnée à l'API ; `.env.example` : les trois variables de nuit et le rôle d'`OLLAMA_URL` ; commentaire « Hermes ↔ Ollama » de `compose.yaml` corrigé.
- [x] Spécification des thèmes : TH17 renvoie à AO20 pour le dernier avis.
- [x] Guides validés au ticket 13 mis en service, version notée (avis 1.1, questionnement 1.2).
- [ ] Relecture d'ensemble des textes anglais par la responsable.
- [ ] Revue de code du chantier ; remarques non corrigées dans un ticket de dette.
- [ ] Version 1.9.0 déployée (`./deployer.sh`), sans APK ; en production : réseau vers Ollama vérifié, premier passage de nuit contrôlé le lendemain, Caddy et sites vérifiés depuis le PC.
