# 04: Installation et mise en production

**What to build:** `INSTALL.md` décrit l'admission par Demande d'accès et l'onglet « Connexions ». Avant le déploiement, la configuration de production est vérifiée pour repérer les Utilisateurs déjà nés de Google ou de Microsoft.

**Blocked by:** 03 — Activation des Fournisseurs de connexion

**Status:** ready-for-agent

Règles : [spécification](../spec.md) CE20, CE24 ; ADR-0026, ADR-0027.

- [ ] `INSTALL.md` : section Google et Microsoft complétée (Demande d'accès, onglet « Connexions », état initial selon `.env`).
- [ ] Production, en lecture seule (autorisée par la responsable fonctionnelle le 30.11.2026) : identifiants Google et Microsoft renseignés ou non ; comptes déjà liés à un fournisseur. Résultat consigné ici avant le déploiement.
- [ ] Déploiement de la nouvelle version, après validation des tickets 01 à 03.

## Commentaires
