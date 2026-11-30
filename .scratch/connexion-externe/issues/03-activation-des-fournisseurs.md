# 03: Activation des Fournisseurs de connexion

**What to build:** Un onglet « Connexions » de l'Administration permet à tout administrateur d'activer ou de désactiver Google et Microsoft. Le choix, mémorisé par ACTA, survit aux déploiements.

**Blocked by:** 02 — Décision de l'administrateur sur les Demandes d'accès

**Status:** ready-for-agent

Règles : [spécification](../spec.md) CE21 à CE30 ; ADR-0027.

- [ ] Onglet après « Demandes d'accès » : un interrupteur par fournisseur, auteur et date de la dernière modification (CE21).
- [ ] Fournisseur sans identifiants : « non configuré », interrupteur grisé (CE22).
- [ ] Les deux fournisseurs peuvent être désactivés ensemble ; mot de passe toujours proposé (CE23).
- [ ] État initial selon `.env`, puis choix mémorisé et réappliqué à Keycloak au démarrage de l'API (CE24).
- [ ] Confirmation de désactivation avec le nombre d'Utilisateurs qui perdent la connexion et « vous » le cas échéant ; activation sans confirmation (CE25).
- [ ] Refus si aucun administrateur au compte actif ne reste capable de se connecter (CE26).
- [ ] Rien d'autre ne change ; sessions en cours conservées ; réactivation sans effet de bord (CE27, CE28).
- [ ] `api-admin` reçoit `manage-identity-providers` (CE30).
- [ ] Politiques RLS, guards et section de `scripts/roles/` (CE29).
- [ ] Tous les libellés en français et en anglais (ADR-0013).

## Commentaires
