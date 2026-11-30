# 04: Installation et mise en production

**What to build:** `INSTALL.md` décrit l'admission par Demande d'accès et l'onglet « Connexions ». Avant le déploiement, la configuration de production est vérifiée pour repérer les Utilisateurs déjà nés de Google ou de Microsoft.

**Blocked by:** 03 — Activation des Fournisseurs de connexion

**Status:** done (validé par la responsable fonctionnelle le 30.11.2026)

Règles : [spécification](../spec.md) CE20, CE24 ; ADR-0026, ADR-0027.

- [x] `INSTALL.md` : section Google et Microsoft complétée (Demande d'accès, onglet « Connexions », état initial selon `.env`).
- [x] Production, en lecture seule (autorisée par la responsable fonctionnelle le 30.11.2026) : identifiants Google et Microsoft renseignés ou non ; comptes déjà liés à un fournisseur. Résultat consigné ici avant le déploiement.
- [x] Déploiement de la nouvelle version, après validation des tickets 01 à 03.

## Commentaires

### 30.11.2026 — Vérification de la production (lecture seule)

Une seule connexion SSH, sans aucune écriture : lecture de `/opt/applications/acta/.env` (valeurs jamais affichées) et requêtes `psql` en transaction lecture seule sur les bases `keycloak` et `acta`.

| Point | Résultat |
|---|---|
| Version en service | 1.2.0 (étiquette `v1.2.0`) |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | vides |
| `MICROSOFT_CLIENT_ID` / `MICROSOFT_CLIENT_SECRET` | vides |
| Fournisseurs du realm `acta` | `google` et `microsoft` présents, désactivés |
| Comptes Keycloak liés à Google ou Microsoft | **aucun** |
| Comptes du realm `acta` (hors compte technique) | 1 |
| Utilisateurs d'ACTA | 1 (l'administrateur) |
| Rôles de `api-admin` | `manage-users`, `view-realm`, `view-users` : **pas encore `manage-identity-providers`** |

**Conséquences pour le déploiement.**
- **CE20** : aucun Utilisateur n'est né de Google ou de Microsoft. Rien à reprendre (ADR-0026 : jamais de Demande d'accès rétroactive).
- **CE24** : sans identifiants, Google et Microsoft seront « non configuré » dans l'onglet « Connexions », interrupteurs grisés ; aucun bouton sur la page de connexion. Rien ne change pour l'administrateur, qui se connecte par mot de passe.
- Le realm doit être réappliqué après le déploiement (nouveaux flux de première connexion, rôle `manage-identity-providers`), puis l'API recréée. D'ici là, le journal de l'API répète « Fournisseurs de connexion non réappliqués » toutes les 15 s, sans autre effet.

**Déploiement prévu** (après accord de la responsable fonctionnelle) :
1. fusion de `connexion-externe` dans `main`, étiquette `v1.3.0` poussée (l'image est publiée par `publier-image.yml`) ;
2. sur le serveur : `git fetch --tags && git checkout v1.3.0` (pour exécuter le `deployer.sh` de la nouvelle version), puis `APPLICATIONS_DIR=/opt/applications bash ./deployer.sh acta 1.3.0` détaché (sauvegarde, migrations 0050 à 0052, démarrage) ;
3. copie de `keycloak/realm.json` dans le socle, `bash /opt/socle/scripts/appliquer-realm.sh acta /opt/applications/acta/.env`, puis `docker compose up -d --force-recreate api` ;
4. contrôle : « version 1.3.0 en service », « Fournisseurs de connexion réappliqués à Keycloak » dans le journal de l'API, onglets « Demandes d'accès » et « Connexions » visibles.

### 30.11.2026 — Décisions de la responsable fonctionnelle

- Déploiement en version 1.3.0 : accordé.
- Un fournisseur est « configuré » dès que son identifiant client (`GOOGLE_CLIENT_ID`, `MICROSOFT_CLIENT_ID`) est renseigné, même sans secret : fonctionnement du ticket 03 conservé (lecture de « ses identifiants » dans CE22 et CE24).

### 30.11.2026 — Déploiement de la version 1.3.0

- `connexion-externe` fusionnée dans `main` ; étiquette `v1.3.0` poussée, image publiée par `publier-image.yml`.
- `deployer.sh acta 1.3.0` : sauvegarde `sauvegardes/acta-avant-1.3.0-20261130-135342.dump`, migrations 0050, 0051 et 0052 appliquées, « version 1.3.0 en service », assistant en service.
- Realm réappliqué (ancienne copie du socle gardée dans `/tmp/acta-realm-avant-1.3.0.json`), puis API recréée : journal « Fournisseurs de connexion réappliqués à Keycloak », API en bonne santé, site joignable.
- Contrôle dans Keycloak : `api-admin` a maintenant `manage-identity-providers` ; Google et Microsoft restent désactivés (non configurés).

**À vérifier par la responsable sur https://acta.socle-eagtasq.fr** : connexion de l'administrateur inchangée ; onglets « Demandes d'accès » (aucune demande) et « Connexions » (Google et Microsoft « non configuré », interrupteurs grisés). La vraie connexion Google ou Microsoft demandera des identifiants OAuth dans `.env` (`INSTALL.md`, section 6).
