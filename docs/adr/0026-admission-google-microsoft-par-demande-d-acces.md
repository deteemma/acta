# ADR-0026 — Connexion Google et Microsoft : admission par Demande d'accès

- **Statut** : accepté (validé par la responsable fonctionnelle le 30.11.2026)
- **Date** : 2026-11-30
- **Précise** : ADR-0005 (connexion Google et Microsoft)
- **Reprend** : ADR-0019, 0023, 0024 et 0028 de mesuraTemporis, dans leur état final

## Contexte

L'ADR-0005 prévoit la connexion par Google et Microsoft. Le realm d'ACTA
déclare les deux fournisseurs avec le parcours standard de Keycloak pour une
première connexion, qui propose une page de profil et peut rattacher un compte
Google ou Microsoft à un compte existant de même e-mail. Pour Microsoft, Keycloak
ne garantit pas l'e-mail : ce rattachement ouvre une prise de contrôle de compte.

mesuraTemporis a traité la même question en plusieurs étapes et a abouti à une
admission sans rattachement, soumise à la décision d'un administrateur. La
responsable fonctionnelle veut la même fonctionnalité dans ACTA, adaptée à ses
règles : un compte n'y est jamais supprimé, seulement désactivé (ticket 05), et
il n'y a pas de Compte initial.

Options envisagées dans mesuraTemporis : admission automatique ; rattachement
par e-mail ; validation par un administrateur ; invitation préalable de
l'e-mail ; liste de domaines autorisés ; restriction de Microsoft aux comptes
d'organisation.

## Décision

**Fournisseurs**
- Google et Microsoft sont proposés. Microsoft accepte tous ses comptes,
  personnels et d'organisation.
- Un compte Google ou Microsoft n'est jamais rattaché à un compte existant. Son
  identifiant est son e-mail ; aucune page de profil ne s'affiche.
- La première connexion est refusée, avec le message standard de Keycloak, si
  l'e-mail est déjà l'e-mail ou l'identifiant d'un compte, s'il est réservé par
  une Demande d'accès, ou si le compte Microsoft ne transmet pas d'e-mail.
- La connexion par identifiant et mot de passe, et par e-mail et mot de passe,
  reste inchangée.

**Demande d'accès**
- La première connexion Google ou Microsoft d'une personne inconnue crée une
  Demande d'accès en attente, et non un Utilisateur.
- En attente, la personne voit une seule page, sur le web et sur le mobile, en
  français et en anglais : sa demande est enregistrée et doit être validée par
  un administrateur, avec son e-mail et un bouton « Se déconnecter ». L'API lui
  refuse tout le reste.
- Une Demande d'accès n'expire pas et leur nombre n'est pas limité.
- Elle réserve son e-mail : créer un compte avec cet e-mail est refusé avec un
  message dédié, qui invite à accepter ou supprimer la demande. Inviter cet
  e-mail dans une initiative donne le même refus qu'un e-mail inconnu, sans
  révéler la demande.

**Décision de l'administrateur**
- Un onglet « Demandes d'accès » de l'Administration, après « Comptes », liste
  les demandes en attente, puis les refusées à part : e-mail, prénom et nom
  transmis par le fournisseur, fournisseur, date. Pour Microsoft, un
  avertissement indique que l'adresse n'est pas garantie et qu'il faut vérifier
  l'identité de la personne avant d'accepter.
- Le nombre de demandes en attente apparaît sur l'onglet et sur l'entrée
  « Administration » du menu, seulement s'il y en a.
- Tout administrateur accepte ou refuse. La décision garde son auteur et sa date.
- **Acceptation** : la personne devient un Utilisateur, sans rôle
  administrateur ni initiative. Elle peut aussitôt être invitée dans une
  initiative. La liste des Comptes affiche sous son nom « admis le … par … ».
- **Refus** : la demande reste refusée ; à chaque connexion, la personne voit
  une page indiquant que sa demande a été refusée. Un administrateur peut
  ensuite l'accepter, ou la supprimer.
- **Suppression d'une demande refusée** : la demande et le compte Keycloak de la
  personne disparaissent, ce qui libère l'e-mail. C'est la seule suppression de
  compte d'ACTA : la personne n'étant pas Utilisateur, elle n'est l'auteur de
  rien.

**Utilisateurs nés d'un fournisseur**
- La liste des Comptes les signale par une mention « Google » ou « Microsoft ».
- Ils peuvent recevoir ou perdre le rôle administrateur comme tout compte.
- Ils se désactivent et se réactivent comme tout compte ; désactivés, ils ne
  peuvent plus se connecter.
- Un Utilisateur créé par un administrateur se connecte uniquement par mot de
  passe et ne passe jamais par une Demande d'accès.

**Existant**
- Les Utilisateurs déjà nés de Google ou de Microsoft avant cette décision
  restent des Utilisateurs, sans Demande d'accès rétroactive.

## Conséquences

- Plus personne n'entre dans ACTA par Google ou Microsoft sans la décision d'un
  administrateur.
- Le message standard de Keycloak est trompeur pour un e-mail déjà pris : la
  personne doit utiliser son mot de passe ou s'adresser à un administrateur.
- L'usurpation d'une adresse par un compte Microsoft repose sur la vigilance de
  l'administrateur au moment d'accepter. Un compte Google dont l'adresse n'est
  ni Gmail ni Workspace garde le même risque résiduel.
- Sans envoi d'e-mail, une demande n'est vue qu'à l'ouverture de l'application
  par un administrateur : l'attente peut être longue.
- Une personne refusée ne peut pas renouveler sa demande d'elle-même.
- Sans limite, un afflux de demandes automatisées encombrerait la liste ; à
  revoir si un abus apparaît.
- La règle « un compte n'est jamais supprimé » (ticket 05, glossaire) connaît
  une exception, limitée aux Demandes d'accès refusées. Le compte technique
  `api-admin` doit pouvoir supprimer ces comptes Keycloak, et eux seuls.
- La définition d'Utilisateur s'étend : personne connectée au moins une fois,
  ou dont la Demande d'accès a été acceptée. Un compte créé par un
  administrateur devient toujours Utilisateur à sa première connexion.
- Nouvelle donnée partagée : politiques RLS, guards NestJS et extension de
  `scripts/tester-roles.sh` (ADR-0006).
- `INSTALL.md` décrit l'admission par Demande d'accès.

> Rappel : un ADR accepté n'est jamais modifié de sa propre initiative. Pour le
> faire évoluer, on propose un nouvel ADR et on attend une validation explicite.
