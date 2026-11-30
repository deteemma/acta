# 01: Première connexion Google ou Microsoft et page d'attente

**What to build:** La première connexion Google ou Microsoft d'une personne inconnue crée une Demande d'accès en attente, sans rattachement ni page de profil. La personne voit une page d'attente, sur le web et sur le mobile, et rien d'autre.

**Status:** ready-for-human (réalisé le 30.11.2026, validation de la responsable fonctionnelle attendue)

Règles : [spécification](../spec.md) CE1 à CE9, CE19, CE20, CE29 ; ADR-0026.

- [x] Realm : flux de première connexion propres à Google et à Microsoft, sans page de profil ni rattachement ; refus avec le message standard si l'e-mail est déjà e-mail ou identifiant d'un compte ; e-mail vérifié exigé pour Google ; refus d'un compte Microsoft sans e-mail (CE1 à CE3).
- [x] Connexion par identifiant ou e-mail et mot de passe inchangée (CE4).
- [x] Première connexion d'une personne inconnue : Demande d'accès en attente (e-mail, prénom, nom, fournisseur, date), pas d'Utilisateur (CE5).
- [x] Page d'attente web et mobile, en français et en anglais, avec l'e-mail et « Se déconnecter » ; l'API refuse tout le reste à la personne en attente (CE6).
- [x] E-mail réservé : création de compte refusée avec un message dédié ; invitation dans une initiative refusée comme un e-mail inconnu (CE8).
- [x] La personne en attente n'apparaît pas dans l'onglet « Comptes » (CE9).
- [x] Comptes créés par un administrateur et Utilisateurs déjà nés d'un fournisseur : aucune Demande d'accès (CE19, CE20).
- [x] Politiques RLS, guards et section de `scripts/roles/` (CE29).
- [x] Tous les libellés en français et en anglais (ADR-0013).

## Commentaires

### 30.11.2026 — Réalisation

**Ce qui a été construit.**
- **Realm** (`keycloak/realm.json`) : flux de première connexion repris de mesuraTemporis, un pour Google et un pour Microsoft.
  - Pas de page de profil, jamais de rattachement : un courriel ou un identifiant déjà pris donne le message standard de Keycloak.
  - Google : seul un courriel vérifié par Google est accepté.
  - Microsoft : un compte sans courriel est refusé.
  - Appliqué au Keycloak local (`socle/scripts/appliquer-realm.sh acta`).
- **Admission** : à chaque requête, l'API reconnaît l'Utilisateur. Sinon, elle cherche sa Demande d'accès. Sinon, elle demande à Keycloak si le compte est lié à Google ou Microsoft :
  - lié : une Demande d'accès en attente est créée (courriel, prénom et nom, fournisseur, date) ;
  - non lié (compte créé par l'administrateur) : la personne devient Utilisateur, comme avant.
- **Page d'attente** : sur le web, même présentation que l'écran d'accueil, avec le titre « Demande d'accès enregistrée », le message, le courriel, « Se déconnecter » et le choix de la langue. Sur le mobile, même contenu.
- **Refus de l'API** : la personne en attente ne reçoit que la réponse à `GET /admission` ; tout le reste répond 403.
- **Courriel réservé** : créer un compte avec ce courriel affiche « Ce courriel est réservé par une demande d'accès : acceptez-la ou supprimez-la. ». Inviter ce courriel dans une initiative donne exactement la réponse d'un courriel inconnu.
- **Onglet « Comptes »** : la personne en attente n'y apparaît pas, et ne peut pas y être modifiée.
- **Base** (migration 0050) : table des Demandes d'accès. L'administrateur les voit toutes, la personne seulement la sienne. Une personne qui a une demande ne peut pas devenir Utilisateur d'elle-même.
- **Contrôles** : section `scripts/roles/36-demandes-d-acces.mjs`, 14 contrôles. Tous les contrôles de permissions passent.

**Pour vérifier sur acta.localhost.**
- Les identifiants Google et Microsoft ne sont pas renseignés en local : les boutons n'apparaissent pas sur l'écran de connexion.
- Un compte local imite une première connexion Google : identifiant `demande@google.test`, mot de passe `Test1234!`. En vous connectant avec lui, vous devez voir la page d'attente.
- Avec le compte `admin`, ce compte n'apparaît pas dans l'onglet « Comptes ». Créer un compte avec le courriel `demande@google.test` affiche le message dédié.

**Limites.**
- La vraie connexion Google ou Microsoft n'a pas été essayée : elle demande des identifiants OAuth (ticket 04, ou vos identifiants de test).
- La page d'attente ne change pas d'elle-même : la personne voit l'effet d'une acceptation (ticket 02) en rechargeant la page.
- La page d'attente du mobile n'a pas été essayée sur un téléphone ; seul le contrôle des types est passé.
