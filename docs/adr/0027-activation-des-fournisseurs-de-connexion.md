# ADR-0027 — Activation des Fournisseurs de connexion par l'administrateur

- **Statut** : accepté (validé par la responsable fonctionnelle le 30.11.2026)
- **Date** : 2026-11-30
- **Complète** : ADR-0026
- **Reprend** : ADR-0029 de mesuraTemporis, dans son état final

## Contexte

Aujourd'hui, Google et Microsoft sont activés au déploiement dès que leurs
identifiants figurent dans `.env` (`GOOGLE_ENABLED`, `MICROSOFT_ENABLED` fournis
par le socle). La responsable fonctionnelle veut, comme dans mesuraTemporis,
qu'un administrateur choisisse depuis ACTA quels Fournisseurs de connexion
l'écran de connexion propose.

Options envisagées : réglage dans la console Keycloak (rien à développer, mais
il faut le compte administrateur du socle, et une réapplication du realm écrase
le choix) ; réglage dans l'application, mémorisé par elle et réappliqué à
Keycloak.

ACTA garde déjà toujours au moins un administrateur au compte actif (ticket 05).

## Décision

**Réglage**
- Un onglet « Connexions » de l'Administration présente Google et Microsoft,
  chacun avec un interrupteur. Tout administrateur peut le changer.
- L'onglet indique qui a fait la dernière modification de chaque fournisseur, et
  quand. Aucun historique complet n'est gardé.
- Un fournisseur sans identifiants dans `.env` est affiché « non configuré », et
  son interrupteur est grisé.
- La connexion par identifiant et mot de passe n'est pas concernée : elle est
  toujours proposée. Les deux fournisseurs peuvent être désactivés ensemble.

**État initial et persistance**
- À l'installation, un fournisseur est activé si ses identifiants sont présents.
- Ensuite, le choix de l'administrateur l'emporte. Il est mémorisé dans la base
  d'ACTA et l'API le réapplique à Keycloak au démarrage : il survit à un
  déploiement et à une réapplication du realm.

**Désactivation**
- Une confirmation indique combien d'Utilisateurs ne pourront plus se
  connecter, et si l'administrateur qui désactive en fait partie. Ne sont
  comptés que les Utilisateurs nés de ce fournisseur, au compte actif, sans mot
  de passe. L'activation se fait sans confirmation.
- La désactivation est refusée si elle ne laisse aucun administrateur au compte
  actif capable de se connecter. Un administrateur est capable de se connecter
  s'il a un mot de passe, même temporaire, ou si son fournisseur reste activé.
- Rien d'autre n'est modifié : les Utilisateurs nés du fournisseur restent
  affichables, invitables et modifiables ; les Demandes d'accès en attente ou
  refusées restent dans la liste et peuvent encore être acceptées, refusées ou
  supprimées.
- Les sessions en cours ne sont pas interrompues : elles durent jusqu'à leur
  expiration normale.

**Réactivation**
- Les comptes du fournisseur se reconnectent comme avant ; les règles de
  l'ADR-0026 s'appliquent de nouveau.

## Conséquences

- Le compte technique `api-admin` reçoit le rôle Keycloak
  `manage-identity-providers`, limité aux fournisseurs, et non `manage-realm`.
- Le réglage est une nouvelle donnée partagée : politiques RLS, guards NestJS et
  extension de `scripts/tester-roles.sh` (ADR-0006).
- Entre un déploiement et le démarrage de l'API, Keycloak suit `.env` quelques
  instants : un fournisseur désactivé peut réapparaître brièvement.
- Une Demande d'accès acceptée pendant que son fournisseur est désactivé donne
  un Utilisateur qui ne pourra se connecter qu'à la réactivation.
- Un changement fait directement dans la console Keycloak est écrasé au
  prochain démarrage de l'API.

> Rappel : un ADR accepté n'est jamais modifié de sa propre initiative. Pour le
> faire évoluer, on propose un nouvel ADR et on attend une validation explicite.
