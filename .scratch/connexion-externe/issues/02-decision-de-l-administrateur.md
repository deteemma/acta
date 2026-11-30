# 02: Décision de l'administrateur sur les Demandes d'accès

**What to build:** Un onglet « Demandes d'accès » de l'Administration permet à tout administrateur d'accepter, refuser ou supprimer les demandes. La personne acceptée devient Utilisateur ; la personne refusée voit une page de refus.

**Blocked by:** 01 — Première connexion Google ou Microsoft et page d'attente

**Status:** ready-for-human (réalisé le 30.11.2026, validation de la responsable fonctionnelle attendue)

Règles : [spécification](../spec.md) CE10 à CE18, CE29 ; ADR-0026.

- [x] Onglet après « Comptes » : demandes en attente (plus anciennes d'abord), puis refusées à part avec l'auteur et la date du refus (CE10).
- [x] Avertissement sur les demandes Microsoft (CE11).
- [x] Nombre de demandes en attente sur l'onglet et sur l'entrée « Administration » du menu, seulement s'il y en a (CE12).
- [x] Accepter et refuser, avec auteur et date ; auteur encore administrateur actif (CE13).
- [x] Acceptation : Utilisateur sans rôle administrateur ni initiative, invitable aussitôt ; « admis le … par … » dans l'onglet « Comptes » (CE14).
- [x] Refus : page de refus web et mobile, en français et en anglais, avec « Se déconnecter » ; une demande refusée peut être acceptée (CE15).
- [x] Suppression d'une demande refusée après confirmation : demande et compte Keycloak supprimés, e-mail libéré ; demande en attente non supprimable (CE16).
- [x] Mention « Google » ou « Microsoft » dans l'onglet « Comptes » ; rôle et désactivation comme tout compte (CE17, CE18).
- [x] Politiques RLS, guards et section de `scripts/roles/` (CE29).
- [x] Tous les libellés en français et en anglais (ADR-0013).

## Commentaires

### 30.11.2026 — Réalisation

**Ce qui a été construit.**
- **Onglet « Demandes d'accès »**, juste après « Comptes ».
  - Une phrase d'aide rappelle que les personnes n'entrent qu'après acceptation, sans initiative ni rôle administrateur.
  - « En attente » : les plus anciennes d'abord, ou « Aucune demande en attente. ».
  - « Refusées » : affichée seulement s'il y en a, les plus récemment refusées d'abord, avec « refusée le … par … ».
  - Chaque demande montre le prénom et le nom transmis, le courriel, le fournisseur et « demande du … ».
  - Pour Microsoft : « Microsoft ne garantit pas cette adresse : vérifiez l'identité de la personne avant d'accepter. ».
- **Boutons** :
  - en attente : « Accepter », « Refuser » ;
  - refusée : « Accepter », « Supprimer ». « Supprimer » demande une confirmation : « Supprimer la demande de … ? Son compte de connexion est supprimé et son courriel libéré. La personne pourra faire une nouvelle demande. ».
  - Après une acceptation : « … est maintenant Utilisateur. ». La liste des Comptes se met à jour.
- **Compteur** : le nombre de demandes en attente s'affiche sur l'onglet et sur l'entrée « Administration » du menu, seulement s'il y en a.
- **Onglet « Comptes »** : une pastille « Google » ou « Microsoft » signale les comptes nés d'un fournisseur ; « admis le … par … » suit le nom d'un compte accepté.
- **Page de refus**, web et mobile : « Demande d'accès refusée », « Votre demande d'accès a été refusée par un administrateur. Vous ne pouvez pas utiliser ACTA. », le courriel et « Se déconnecter ».
- **Règles** :
  - l'auteur doit être encore administrateur actif dans Keycloak, même si son jeton est plus ancien ;
  - une demande refusée ne se refuse plus ; une demande en attente ne se supprime pas ;
  - deux administrateurs qui décident en même temps : le second reçoit un message, et la liste se met à jour.
- **Base** (migration 0051) : les décisions passent uniquement par des fonctions réservées à l'administrateur. L'acceptation crée l'Utilisateur et garde l'auteur et la date ; le refus garde l'auteur et la date.
- **Contrôles** : 14 contrôles ajoutés à `scripts/roles/36-demandes-d-acces.mjs`. Tous les contrôles de permissions passent.

**Pour vérifier sur acta.localhost.**
- Deux demandes locales attendent :
  - `demande@google.test` (Camille Demande) ;
  - `demande@microsoft.test` (Dominique Microsoft), avec l'avertissement.
- Les deux comptes se connectent avec le mot de passe `Test1234!`.
- Avec `admin` : le compteur s'affiche sur « Administration » et sur l'onglet. Refusez une demande, puis connectez-vous avec ce compte : la page de refus s'affiche. Acceptez-la ensuite : le compte apparaît dans « Comptes » avec la pastille et « admis le … par … », et la personne entre dans ACTA en rechargeant la page. Supprimez l'autre demande après l'avoir refusée.

**Limites.**
- Le compteur du menu se met à jour à l'ouverture d'ACTA et après chaque décision. Il ne voit pas arriver une nouvelle demande pendant que l'administrateur travaille.
- La page d'attente ne change pas d'elle-même : la personne voit l'acceptation ou le refus en rechargeant la page.
- Les pages ne sont pas vérifiées dans le navigateur pendant cette session, ni la page de refus sur un téléphone.
