# 05: Installation et mise en production

**What to build:** `INSTALL.md` explique les Réglages d'installation à la personne qui gère le serveur, puis la nouvelle version est déployée.

**Blocked by:** 02 — Réglages d'installation et adresse de l'assistant ; 03 — Identifiants Google et Microsoft ; 04 — Modèle de l'assistant (ou son abandon)

**Status:** ready-for-agent

Règles : [spécification](../spec.md) RI4, RI21 ; ADR-0029.

- [ ] `INSTALL.md` : quelles variables se règlent dans l'Administration ; une valeur remplacée dans l'Administration l'emporte sur le `.env` tant que personne n'est revenu à la valeur du fichier (RI4) ; les secrets saisis figurent dans les sauvegardes (RI21).
- [ ] Commentaires du `.env.example` mis à jour pour les variables concernées.
- [ ] Déploiement de la nouvelle version, après validation des tickets 02 à 04 et accord de la responsable fonctionnelle pour toute intervention sur le serveur.

## Commentaires
