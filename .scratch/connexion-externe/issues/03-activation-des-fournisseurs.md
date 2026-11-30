# 03: Activation des Fournisseurs de connexion

**What to build:** Un onglet « Connexions » de l'Administration permet à tout administrateur d'activer ou de désactiver Google et Microsoft. Le choix, mémorisé par ACTA, survit aux déploiements.

**Blocked by:** 02 — Décision de l'administrateur sur les Demandes d'accès

**Status:** ready-for-human (à valider par la responsable fonctionnelle)

Règles : [spécification](../spec.md) CE21 à CE30 ; ADR-0027.

- [x] Onglet après « Demandes d'accès » : un interrupteur par fournisseur, auteur et date de la dernière modification (CE21).
- [x] Fournisseur sans identifiants : « non configuré », interrupteur grisé (CE22).
- [x] Les deux fournisseurs peuvent être désactivés ensemble ; mot de passe toujours proposé (CE23).
- [x] État initial selon `.env`, puis choix mémorisé et réappliqué à Keycloak au démarrage de l'API (CE24).
- [x] Confirmation de désactivation avec le nombre d'Utilisateurs qui perdent la connexion et « vous » le cas échéant ; activation sans confirmation (CE25).
- [x] Refus si aucun administrateur au compte actif ne reste capable de se connecter (CE26).
- [x] Rien d'autre ne change ; sessions en cours conservées ; réactivation sans effet de bord (CE27, CE28).
- [x] `api-admin` reçoit `manage-identity-providers` (CE30).
- [x] Politiques RLS, guards et section de `scripts/roles/` (CE29).
- [x] Tous les libellés en français et en anglais (ADR-0013).

## Commentaires

### 30.11.2026 — Réalisation

**Ce qui a été construit.**
- **Onglet « Connexions »** (« Sign-in » en anglais), juste après « Demandes d'accès ».
  - Une phrase d'aide rappelle que la connexion par identifiant et mot de passe est toujours proposée.
  - Google, puis Microsoft : état « activé », « désactivé » ou « non configuré », « modifié le … par … » après un premier changement, et l'interrupteur « Proposer … à la connexion ».
  - Sans identifiant dans `.env` (`GOOGLE_CLIENT_ID`, `MICROSOFT_CLIENT_ID`) : « non configuré », interrupteur grisé.
- **Désactivation** : une confirmation dit « Désactiver … ? N Utilisateur(s) né(s) de …, sans mot de passe, ne pourront plus se connecter. Les sessions en cours sont conservées. », et ajoute « Vous en faites partie : … » le cas échéant. **Activation** : immédiate, sans confirmation.
- **Règles** :
  - refus si plus aucun administrateur au compte actif ne pourrait se connecter (mot de passe, même temporaire, ou fournisseur resté activé) ;
  - l'auteur doit être encore administrateur actif dans Keycloak ;
  - les deux fournisseurs peuvent être désactivés ensemble ;
  - un fournisseur non configuré ne peut être ni activé ni désactivé, même par un appel direct à l'API.
- **Persistance** : le choix est gardé en base (migration 0052), avec l'auteur et la date de la dernière modification seulement. Au démarrage, l'API le réapplique à Keycloak, et réessaie toutes les 15 s si Keycloak ne répond pas. Sans choix, le fournisseur suit `.env`.
- **Rien d'autre ne change** : comptes, Demandes d'accès et sessions en cours restent intacts.
- **Keycloak** : `api-admin` reçoit `manage-identity-providers` dans `keycloak/realm.json`. Le realm local a été réappliqué. En production, il faudra le réappliquer au déploiement (ticket 04).
- **Contrôles** : 16 contrôles dans `scripts/roles/37-activation-des-fournisseurs.mjs`, plus 12 tests de règles dans `shared/`. Tous passent. Le cas d'un fournisseur configuré n'est contrôlé que si ses identifiants sont dans `.env` ; le réglage est alors remis exactement dans son état d'avant.

**Pour vérifier sur acta.localhost.**
- En local, Google et Microsoft n'ont pas d'identifiants : les deux s'affichent « non configuré », interrupteur grisé.
- Pour essayer l'interrupteur et la confirmation, il faut renseigner des identifiants de test dans `.env`, réappliquer le realm, puis reconstruire.

### 30.11.2026 — Décisions de la responsable fonctionnelle

- Un fournisseur « non configuré » ne peut être ni activé ni désactivé, même par un appel direct à l'API : validé.
- La confirmation de désactivation garde « Les sessions en cours sont conservées. » : validé.
- La lecture du réglage sans utilisateur, au démarrage de l'API, est couverte par l'ADR-0027 : validé, sans nouvel ADR.
