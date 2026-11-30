# 01: Première connexion Google ou Microsoft et page d'attente

**What to build:** La première connexion Google ou Microsoft d'une personne inconnue crée une Demande d'accès en attente, sans rattachement ni page de profil. La personne voit une page d'attente, sur le web et sur le mobile, et rien d'autre.

**Status:** ready-for-agent

Règles : [spécification](../spec.md) CE1 à CE9, CE19, CE20, CE29 ; ADR-0026.

- [ ] Realm : flux de première connexion propres à Google et à Microsoft, sans page de profil ni rattachement ; refus avec le message standard si l'e-mail est déjà e-mail ou identifiant d'un compte ; e-mail vérifié exigé pour Google ; refus d'un compte Microsoft sans e-mail (CE1 à CE3).
- [ ] Connexion par identifiant ou e-mail et mot de passe inchangée (CE4).
- [ ] Première connexion d'une personne inconnue : Demande d'accès en attente (e-mail, prénom, nom, fournisseur, date), pas d'Utilisateur (CE5).
- [ ] Page d'attente web et mobile, en français et en anglais, avec l'e-mail et « Se déconnecter » ; l'API refuse tout le reste à la personne en attente (CE6).
- [ ] E-mail réservé : création de compte refusée avec un message dédié ; invitation dans une initiative refusée comme un e-mail inconnu (CE8).
- [ ] La personne en attente n'apparaît pas dans l'onglet « Comptes » (CE9).
- [ ] Comptes créés par un administrateur et Utilisateurs déjà nés d'un fournisseur : aucune Demande d'accès (CE19, CE20).
- [ ] Politiques RLS, guards et section de `scripts/roles/` (CE29).
- [ ] Tous les libellés en français et en anglais (ADR-0013).

## Commentaires
