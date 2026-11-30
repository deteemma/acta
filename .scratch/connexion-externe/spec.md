# Spécification — Connexion Google et Microsoft

Décidée avec la responsable fonctionnelle le 30.11.2026, par reprise de mesuraTemporis (ADR-0019, 0023, 0024, 0028 et 0029 de cette application, dans leur état final), adaptée aux règles d'ACTA. Décisions d'architecture : [ADR-0026](../../docs/adr/0026-admission-google-microsoft-par-demande-d-acces.md) et [ADR-0027](../../docs/adr/0027-activation-des-fournisseurs-de-connexion.md). Vocabulaire : [`CONTEXT.md`](../../CONTEXT.md), section « Partage et accès » (Utilisateur, Demande d'accès, Fournisseur de connexion, Compte désactivé).

**Statut : rédigée le 30.11.2026 à partir des décisions validées, découpée en tickets 01 à 04 ; relecture de la responsable fonctionnelle attendue.**

## Objectif

Une personne peut se connecter à ACTA avec son compte Google ou Microsoft. Elle n'entre qu'après l'acceptation de sa Demande d'accès par un administrateur. Un administrateur choisit quels Fournisseurs de connexion l'écran de connexion propose.

## Périmètre

Compris :
- le web et le mobile (page d'attente et page de refus seulement, sur le mobile) ;
- le realm Keycloak d'ACTA, l'API, la base et les onglets d'administration ;
- `INSTALL.md` et la vérification de la production avant le déploiement.

Non compris :
- le Compte initial de mesuraTemporis (ADR-0018 et 0025) : le premier administrateur d'ACTA se crée toujours dans la console Keycloak ;
- l'envoi d'e-mail ;
- les écrans d'administration sur le mobile.

## Source pour le code

L'implémentation de mesuraTemporis (`C:\nvm4w\socleApp\mesuraTemporis`) sert de référence, en particulier :
- `keycloak/realm.json` : flux `google first broker login` et `microsoft first broker login` (avec les sous-flux « creation » et « sans email ») ;
- `shared/src/access-requests.ts`, `shared/src/identity-providers.ts` et leurs tests ;
- `api/src/users/access-requests.service.ts`, `api/src/identity-providers/` ;
- `api/migrations/0003_demande_acces.sql`, `0004_decision_demande_acces.sql`, `0005_fournisseur_connexion.sql` ;
- `web/src/pages/WaitingPage.tsx`, `ConnectionsPage.tsx`, `UsersPage.tsx`.

Le code se réécrit selon les normes d'ACTA (`CODING_STANDARDS.md`, composants maison ADR-0017, textes bilingues ADR-0013) ; il ne se copie pas tel quel. En cas d'écart entre mesuraTemporis et cette spec, **la spec l'emporte** ; en cas de doute, s'arrêter et poser la question à la responsable fonctionnelle (`CLAUDE.md`).

## Décisions

### Fournisseurs et première connexion (ADR-0026)

- **CE1** — Google et Microsoft sont proposés. Microsoft accepte tous ses comptes, personnels et d'organisation.
- **CE2** — Un compte Google ou Microsoft n'est **jamais rattaché** à un compte existant. Son identifiant est son e-mail ; aucune page de profil ne s'affiche.
- **CE3** — La première connexion est **refusée avec le message standard de Keycloak** si l'e-mail est déjà l'e-mail ou l'identifiant d'un compte, s'il est réservé par une Demande d'accès, ou si le compte Microsoft ne transmet pas d'e-mail (aucune Demande d'accès n'est alors créée). L'e-mail vérifié par Google est exigé.
- **CE4** — La connexion par identifiant et mot de passe, et par e-mail et mot de passe, reste inchangée.

### Demande d'accès (ADR-0026)

- **CE5** — La première connexion Google ou Microsoft d'une personne inconnue crée une **Demande d'accès en attente**, et non un Utilisateur. Elle garde l'e-mail, le prénom et le nom transmis par le fournisseur, le fournisseur et la date.
- **CE6** — **Page d'attente**, sur le web et sur le mobile, en français et en anglais : la demande est enregistrée et doit être validée par un administrateur, avec l'e-mail de la personne et un bouton « Se déconnecter ». L'API refuse tout le reste à la personne en attente.
- **CE7** — Une Demande d'accès n'expire pas ; leur nombre n'est pas limité.
- **CE8** — Elle **réserve son e-mail** :
  - créer un compte avec cet e-mail depuis l'onglet « Comptes » est refusé avec un message dédié, qui invite à accepter ou supprimer la demande ;
  - inviter cet e-mail dans une initiative donne le même refus qu'un e-mail inconnu, sans révéler la demande.
- **CE9** — Une personne en attente ou refusée n'apparaît pas dans l'onglet « Comptes » : elle n'est pas Utilisateur.

### Décision de l'administrateur (ADR-0026)

- **CE10** — Onglet **« Demandes d'accès »** de l'Administration, juste après « Comptes » : les demandes en attente (les plus anciennes d'abord), puis les refusées à part. Chaque demande montre e-mail, prénom et nom transmis, fournisseur et date ; une demande refusée montre aussi qui l'a refusée et quand.
- **CE11** — Pour une demande Microsoft, un **avertissement** indique que l'adresse n'est pas garantie et qu'il faut vérifier l'identité de la personne avant d'accepter.
- **CE12** — Le **nombre de demandes en attente** apparaît sur l'onglet et sur l'entrée « Administration » du menu, seulement s'il y en a.
- **CE13** — Tout administrateur accepte ou refuse. La décision garde son auteur et sa date. L'auteur doit être encore administrateur actif dans Keycloak (règle du ticket 05 de la phase 1).
- **CE14** — **Acceptation** : la personne devient un Utilisateur, sans rôle administrateur ni initiative, et peut aussitôt être invitée dans une initiative. Dans l'onglet « Comptes », son nom porte « admis le … par … ». Elle entre dans ACTA à sa connexion suivante (ou au rafraîchissement de sa page d'attente).
- **CE15** — **Refus** : la demande reste refusée ; à chaque connexion, la personne voit une page, en français et en anglais, indiquant que sa demande a été refusée, avec un bouton « Se déconnecter ». Une demande refusée peut ensuite être acceptée, ou supprimée.
- **CE16** — **Suppression d'une demande refusée**, après confirmation : la demande et le compte Keycloak de la personne disparaissent, ce qui libère l'e-mail. Seule suppression de compte d'ACTA ; une demande en attente ne se supprime pas (il faut d'abord la refuser).

### Utilisateurs nés d'un fournisseur (ADR-0026)

- **CE17** — L'onglet « Comptes » les signale par une mention discrète « Google » ou « Microsoft » ; rien pour les comptes à mot de passe.
- **CE18** — Ils reçoivent ou perdent le rôle administrateur, se désactivent et se réactivent comme tout compte ; désactivés, ils ne peuvent plus se connecter.
- **CE19** — Un Utilisateur créé par un administrateur se connecte uniquement par mot de passe et ne passe jamais par une Demande d'accès.
- **CE20** — Les Utilisateurs déjà nés de Google ou de Microsoft avant le déploiement restent des Utilisateurs, sans Demande d'accès rétroactive.

### Activation des Fournisseurs de connexion (ADR-0027)

- **CE21** — Onglet **« Connexions »** de l'Administration, après « Demandes d'accès » : Google et Microsoft, chacun avec un interrupteur, l'auteur et la date de sa dernière modification (pas d'historique). Tout administrateur peut le changer.
- **CE22** — Un fournisseur sans identifiants dans `.env` est affiché « non configuré », interrupteur grisé.
- **CE23** — La connexion par mot de passe est toujours proposée ; les deux fournisseurs peuvent être désactivés ensemble.
- **CE24** — **État initial** : à l'installation, un fournisseur est activé si ses identifiants sont présents. Ensuite, le choix de l'administrateur, mémorisé dans la base, l'emporte ; l'API le réapplique à Keycloak au démarrage.
- **CE25** — **Désactivation** : une confirmation indique combien d'Utilisateurs ne pourront plus se connecter (nés de ce fournisseur, au compte actif, sans mot de passe), et si l'administrateur qui désactive en fait partie. L'activation se fait sans confirmation.
- **CE26** — La désactivation est **refusée** si elle ne laisse aucun administrateur au compte actif capable de se connecter : un administrateur en est capable s'il a un mot de passe, même temporaire, ou si son fournisseur reste activé.
- **CE27** — Rien d'autre ne change à la désactivation : Utilisateurs du fournisseur affichables, invitables, modifiables ; Demandes d'accès encore traitables ; sessions en cours non interrompues.
- **CE28** — **Réactivation** : les comptes du fournisseur se reconnectent comme avant ; CE1 à CE20 s'appliquent de nouveau.

### Droits (ADR-0006)

- **CE29** — Demandes d'accès et réglage des fournisseurs sont des données partagées : politiques RLS, guards NestJS et une section de `scripts/roles/` par ticket. Seul l'administrateur voit et décide les demandes, et change le réglage ; la personne en attente ne voit que sa propre demande.
- **CE30** — Le compte technique `api-admin` reçoit `manage-identity-providers` (et non `manage-realm`).

## Vérification locale

Google et Microsoft demandent de vraies applications OAuth : la vérification de bout en bout se fait avec les identifiants de test de la responsable, ou en production après déploiement. Les règles se vérifient sans fournisseur par les tests de `shared/` et par `scripts/tester-roles.sh` (comptes de fédération simulés dans Keycloak si besoin).

## Tickets

| Ticket | Contenu | Décisions |
|---|---|---|
| [01](issues/01-premiere-connexion-et-page-d-attente.md) | Première connexion Google ou Microsoft, Demande d'accès, page d'attente | CE1 à CE9, CE19, CE20, CE29 |
| [02](issues/02-decision-de-l-administrateur.md) | Onglet « Demandes d'accès » : accepter, refuser, supprimer | CE10 à CE18, CE29 |
| [03](issues/03-activation-des-fournisseurs.md) | Onglet « Connexions » | CE21 à CE30 |
| [04](issues/04-installation-et-production.md) | `INSTALL.md`, vérification de la production, déploiement | CE20, CE24 |
