# 14: Connexion gardée sans réseau

**What to build:** La connexion survit à la relance de l'application, avec ou sans réseau, grâce à un jeton hors ligne de Keycloak gardé sur le téléphone. Une session expirée au retour du réseau cache la copie jusqu'à la reconnexion du même utilisateur. Un autre utilisateur qui se connecte efface le contenu du précédent.

**Blocked by:** 13 — Copie locale et consultation hors ligne

**Status:** done (validé par la responsable fonctionnelle le 05.12.2026)

Règles : [spécification](../spec.md) HL8 à HL14, HL26, HL27 (connexion sans réseau), HL28 ; [ticket 09](09-sessions-keycloak-hors-ligne.md) ; [ticket 10](10-connexion-sans-reseau.md) ; maquette du [ticket 06](06-maquette-etat-hors-ligne.md).

- [x] Le mobile demande `offline_access` à la connexion et range le jeton dans `expo-secure-store` (HL8). Vérifier que le client `mobile` du realm le permet déjà. Rien ne change dans le socle ni dans les durées de Keycloak (HL9).
- [x] Relance sans réseau : ouverture directe sur la copie, sans écran de connexion. Relance avec réseau : renouvellement silencieux.
- [x] Pas de connexion et pas de réseau : l'écran de connexion affiche « La connexion demande du réseau. Réessayez une fois connecté à Internet. » (HL27).
- [x] Renouvellement refusé au retour du réseau, que la session ait expiré ou que le compte ait été désactivé (HL10, HL13, HL28) :
  - écran « Votre session a expiré », copie cachée mais gardée ;
  - le nombre de créations en attente s'affiche dès qu'elles existent (ticket 15).
- [x] Reconnexion du même utilisateur (même `sub`) : remplacement de la copie. L'envoi préalable des créations en attente se branche au ticket 15.
- [x] Connexion d'un autre utilisateur (`sub` différent) : effacement du contenu du précédent avant tout chargement (HL12). La fenêtre d'avertissement HL26 s'affiche s'il reste des créations en attente, et « Annuler » ramène à l'écran de connexion sans connecter personne.
- [x] Déconnexion volontaire : jeton, copie et créations en attente effacés (HL11).
- [x] Textes en français et en anglais, tels que fixés au ticket 06.
- [x] Validation dans l'application de développement (HL34) : relance en mode avion, session expirée (forcée depuis Keycloak), changement d'utilisateur.

## Commentaires

### 05.12.2026 — Réalisation

- Règles dans `shared/src/offline-session.ts` (testées) : suite d'une connexion selon l'utilisateur précédent et ses créations en attente (`signInOutcome` : garder, effacer, ou avertir d'abord), relecture de la connexion gardée et son état (connecté, session expirée, déconnecté). Accord des pluriels dans `shared/src/i18n.ts` (`pluralForm`).
- Le client `mobile` du realm permet déjà `offline_access` (scope optionnel par défaut de Keycloak, ticket 09) : rien ne change dans le socle.
- Connexion gardée dans `expo-secure-store` (`mobile/src/kept-session-store.ts`) : le jeton hors ligne, l'utilisateur à qui appartient le contenu du téléphone et sa dernière admission. **Nouveau module natif** : « ACTA dev » est à reconstruire et à réinstaller pour ce ticket.
- Le jeton d'accès (5 min) se renouvelle seul par le jeton hors ligne (`mobile/src/session.ts`), avant un appel s'il a expiré, ou après un 401. Un refus de Keycloak (`invalid_grant` : session expirée ou compte désactivé) cache la copie sans l'effacer et affiche « Votre session a expiré ».
- Le nombre de créations en attente vaut 0 jusqu'au ticket 15 : la ligne « {n} actions attendent d'être envoyées… » et la fenêtre « Effacer les données de l'utilisateur précédent ? » sont en place, mais ne peuvent pas encore s'afficher.

Points d'interprétation, confirmés par la responsable le 05.12.2026 :

1. **Configuration de l'installation gardée sur le téléphone** : l'adresse de Keycloak et l'identifiant du client `mobile` (`/api/config`) sont gardés avec la copie. Sans eux, l'application ne pourrait pas s'ouvrir sans réseau (HL8).
2. **Dernière admission gardée** : relancée sans réseau, l'application reprend la dernière admission lue (admis, en attente, refusé), relue dès que le réseau revient.
3. **Déconnexion volontaire** : en plus de l'effacement sur le téléphone (HL11), le jeton hors ligne est révoqué auprès de Keycloak si le réseau est là, pour que la session ne reste pas ouverte côté serveur. Sans réseau, il est seulement oublié. Même chose pour le jeton obtenu quand on choisit « Annuler » dans la fenêtre HL26.
4. **Écran de connexion sans réseau** : la phrase « La connexion demande du réseau… » s'affiche aussi sur l'écran « Votre session a expiré » si le réseau retombe, et le bouton « Se connecter » est grisé tant qu'il n'y a pas de réseau.
5. **Singulier des textes à compteur**, déduit des textes au pluriel du ticket 06 : « 1 action attend d'être envoyée : elle partira après votre reconnexion. » et « Ce téléphone garde 1 action d'un autre utilisateur, qui n'a pas été envoyée. Si vous continuez, elle sera effacée définitivement. » (anglais : *"1 action is waiting to be sent: it will go after you sign in again."*, *"This phone holds 1 action from another user that has not been sent. If you continue, it will be permanently erased."*).
6. **Fenêtre HL26** : toucher hors de la fenêtre ou le bouton retour d'Android valent « Annuler ».

### 05.12.2026 — Revue

Corrigé :
- relance sans réseau : la configuration gardée est lue d'abord, sans attendre l'échec de l'appel au serveur ; l'écran « La connexion demande du réseau » ne s'affiche plus pour une personne connectée ;
- relance avec réseau : le jeton est renouvelé avant de montrer la copie, pour qu'une session expirée ne la laisse pas apparaître un instant (HL10) ;
- connexion refusée si Keycloak n'accorde pas le jeton hors ligne, avec « Connexion impossible : offline_access » ;
- connexion gardée illisible : le contenu du téléphone est effacé par précaution à la connexion suivante, comme pour un autre utilisateur (HL12) ;
- effacement impossible au changement d'utilisateur : personne n'est connecté, et l'erreur s'affiche ;
- une écriture de la copie en cours pendant un effacement ne lui survit plus ;
- renouvellement du jeton qui croise la mise à jour de l'admission : il n'est plus pris pour une session expirée ;
- règle de l'admission gardée à la reconnexion du même utilisateur déplacée dans `shared/` (`keptSessionAfterSignIn`, testée).

Laissé tel quel :
- le nom `owner` de la connexion gardée reprend celui de la copie (ticket 13), pour l'utilisateur à qui appartient le contenu du téléphone, et non le rôle Propriétaire d'une initiative ;
- configuration illisible au serveur avec du réseau, sans configuration gardée : nouvel essai au prochain retour du réseau seulement.

### 05.12.2026 — Validation par la responsable fonctionnelle

- Les six points d'interprétation sont acceptés.
- « ACTA dev » charge son code depuis le PC : en mode avion, elle ne démarre pas (« failed to connect »). La relance sans réseau ne se valide donc pas avec elle. Une variante autonome d'« ACTA dev » a été construite pour l'occasion (`./gradlew assembleRelease`, même paquet et même clé de débogage, code intégré), puis installée par-dessus.
- Un premier essai avait ramené l'écran d'accueil : le téléphone chargeait le code d'un ancien serveur de développement, lancé dans une session précédente. Avec la variante autonome, qui contient le code de ce ticket, tout fonctionne.
- Validés : connexion, relance avec réseau, relance en mode avion, retour du réseau, session expirée forcée depuis Keycloak, reconnexion, autre utilisateur, déconnexion volontaire.
- Ticket validé.
