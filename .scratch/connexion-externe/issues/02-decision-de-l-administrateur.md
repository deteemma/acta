# 02: Décision de l'administrateur sur les Demandes d'accès

**What to build:** Un onglet « Demandes d'accès » de l'Administration permet à tout administrateur d'accepter, refuser ou supprimer les demandes. La personne acceptée devient Utilisateur ; la personne refusée voit une page de refus.

**Blocked by:** 01 — Première connexion Google ou Microsoft et page d'attente

**Status:** ready-for-agent

Règles : [spécification](../spec.md) CE10 à CE18, CE29 ; ADR-0026.

- [ ] Onglet après « Comptes » : demandes en attente (plus anciennes d'abord), puis refusées à part avec l'auteur et la date du refus (CE10).
- [ ] Avertissement sur les demandes Microsoft (CE11).
- [ ] Nombre de demandes en attente sur l'onglet et sur l'entrée « Administration » du menu, seulement s'il y en a (CE12).
- [ ] Accepter et refuser, avec auteur et date ; auteur encore administrateur actif (CE13).
- [ ] Acceptation : Utilisateur sans rôle administrateur ni initiative, invitable aussitôt ; « admis le … par … » dans l'onglet « Comptes » (CE14).
- [ ] Refus : page de refus web et mobile, en français et en anglais, avec « Se déconnecter » ; une demande refusée peut être acceptée (CE15).
- [ ] Suppression d'une demande refusée après confirmation : demande et compte Keycloak supprimés, e-mail libéré ; demande en attente non supprimable (CE16).
- [ ] Mention « Google » ou « Microsoft » dans l'onglet « Comptes » ; rôle et désactivation comme tout compte (CE17, CE18).
- [ ] Politiques RLS, guards et section de `scripts/roles/` (CE29).
- [ ] Tous les libellés en français et en anglais (ADR-0013).

## Commentaires
