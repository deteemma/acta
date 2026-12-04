# 05: Installation et mise en production

**What to build:** `INSTALL.md` explique les Réglages d'installation à la personne qui gère le serveur, puis la nouvelle version est déployée.

**Blocked by:** 02 — Réglages d'installation et adresse de l'assistant ; 03 — Identifiants Google et Microsoft ; 04 — Modèle de l'assistant (ou son abandon)

**Status:** ready-for-human (à valider en production par la responsable fonctionnelle)

Règles : [spécification](../spec.md) RI4, RI21 ; ADR-0029.

- [x] `INSTALL.md` : quelles variables se règlent dans l'Administration ; une valeur remplacée dans l'Administration l'emporte sur le `.env` tant que personne n'est revenu à la valeur du fichier (RI4) ; les secrets saisis figurent dans les sauvegardes (RI21).
- [x] Commentaires du `.env.example` mis à jour pour les variables concernées.
- [x] Déploiement de la nouvelle version, après validation des tickets 02 à 04 et accord de la responsable fonctionnelle pour toute intervention sur le serveur.

## Commentaires

### 04.12.2026 — Réalisation de la documentation

- `INSTALL.md` § 8 (nouveau) « Réglages d'installation » : liste des variables et de leur onglet, priorité de l'Administration sur `.env` tant que personne n'est revenu à la valeur du fichier (RI4), origine affichée, refus du retour au fichier, effet immédiat, historique, Keycloak après `appliquer-realm.sh`, secrets en clair dans la base et ses sauvegardes (RI21).
- Renvois au § 8 dans les § 6.2, 6.3, 7.2 et « Mettre à jour ». Le § 6.3 signale l'écart entre les deux voies : un fournisseur configuré par `.env` s'active seul au redémarrage (ADR-0027), un fournisseur configuré dans l'Administration reste désactivé (RI16).
- `.env.example` : commentaires des variables Google, Microsoft, `HERMES_URL`, `HERMES_API_KEY` et `OLLAMA_MODEL`.

Points soumis à la responsable fonctionnelle (conséquences du code, sans règle nouvelle) :

1. **Retirer l'assistant** (§ 7.3 et § 7.4) : il faut désormais vider aussi `HERMES_API_KEY`. Vider la seule adresse du fichier ne suffit plus si une adresse a été saisie dans l'Administration, et le retour à un fichier sans adresse est refusé (décision du 02.12.2026).
2. **Conseil à la personne qui gère le serveur** (§ 8) : avant de modifier un Réglage d'installation dans `.env`, vérifier son origine dans l'onglet, et faire revenir à la valeur du fichier s'il est remplacé.

### 04.12.2026 — Décisions de la responsable fonctionnelle

Les deux points sont confirmés. Accord donné pour le déploiement de la version 1.5.0.

### 04.12.2026 — Déploiement

Version 1.5.0 (tickets 02 à 05, migrations 0053 à 0055) déployée sur https://acta.socle-eagtasq.fr : base sauvegardée par `deployer.sh`, migrations appliquées, journal terminé par « version 1.5.0 en service » et « Assistant en service ». L'API est saine et a réappliqué les fournisseurs de connexion à Keycloak. `keycloak/realm.json` inchangé : pas de réapplication du realm. Les valeurs du `.env` du serveur s'affichent comme « valeur du fichier ».
