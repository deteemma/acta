# Spécification — Premier lot hors-ligne du mobile

Cadrée avec la responsable fonctionnelle le 04.12.2026 ([carte](map.md), tickets 01 à 10). Décisions d'architecture :
- [ADR-0030](../../docs/adr/0030-hors-ligne-mobile-par-copie-locale.md) (copie locale, sans PowerSync), accepté ;
- [ADR-0031](../../docs/adr/0031-numero-de-version-du-mobile.md) (numéro de version du mobile), accepté.

Vocabulaire : [`CONTEXT.md`](../../CONTEXT.md) (Hors ligne sur mobile, Données présentes sur le téléphone, Création en attente).

**Statut : validée par la responsable fonctionnelle le 04.12.2026, avec l'ADR-0031, découpée en tickets 11 à 17.**

## Objectif

Pendant un atelier chez un client, sans réseau, un BA consulte ses actions et en note de nouvelles. Tout remonte au serveur au retour du réseau. L'application lui arrive sous la forme d'un APK Android installé.

## Périmètre

Compris :
- les fonctions **déjà présentes** sur le mobile : « Mes actions », la fiche d'une action (en lecture seule), la création rapide d'une action et la liste des initiatives ;
- la connexion gardée sans réseau, l'état hors ligne visible et les créations en attente ;
- le retrait de l'ébauche PowerSync ;
- l'APK Android, son numéro de version et sa publication sur le serveur de production ;
- l'API pour la création sans doublon, les raisons de refus et le numéro du dernier APK ;
- `INSTALL.md`, `.env.example`, `compose.yaml` et un nouveau `docs/guide-mobile.md`.

Non compris (voir « Hors périmètre » de la [carte](map.md)) :
- modifier une action hors ligne ;
- créer une initiative hors ligne ;
- toute nouvelle fonction du mobile ;
- les actions des autres membres ;
- le hors-ligne sur le web (ADR-0001) ;
- l'iPhone, Google Play, EAS Update et toute autre installation d'ACTA que le serveur de production.

## Décisions

### Données sur le téléphone (ADR-0030, ticket 08)

- **HL1** — Le hors-ligne est toujours actif, sans option.
- **HL2** — Le téléphone garde une copie locale de quatre choses :
  - mes actions (celles dont je suis responsable) des initiatives non archivées, tous statuts confondus (Terminée et Annulée comprises), chacune avec sa fiche complète : parties prenantes, besoins, exigences et description ;
  - la liste des initiatives dont je suis membre ;
  - le référentiel BABOK ;
  - les types de tickets.
- **HL3** — Une initiative archivée reste dans la copie avec son code, son nom et la marque « Archivée », mais sans ses actions. Elle figure dans la liste des initiatives et dans le filtre de « Mes actions » (choix du 04.12.2026).
- **HL4** — La copie est remplacée en entier à quatre moments, sans aucun rafraîchissement à intervalle régulier :
  - à l'ouverture de l'application, si le réseau est là ;
  - au retour du réseau, **après** l'envoi des créations en attente ;
  - quand on tire l'écran pour actualiser ;
  - après chaque création réussie.
- **HL5** — Ce qui manque dans la nouvelle réponse quitte le téléphone : une initiative dont j'ai perdu l'accès, ou une action qui n'est plus à moi. Une initiative archivée perd ses actions (HL3).
- **HL6** — La copie n'a pas de durée de validité. Seule la date de la dernière synchronisation s'affiche (HL22).
- **HL7** — Hors ligne, une action modifiée ailleurs apparaît dans l'état de la dernière synchronisation.

### Connexion sans réseau (tickets 09 et 10)

- **HL8** — La connexion survit à la relance de l'application, avec ou sans réseau. Le téléphone garde un jeton hors ligne de Keycloak (`offline_access`) dans `expo-secure-store`. Relancée sans réseau, l'application s'ouvre directement sur la copie locale. Avec du réseau, elle renouvelle la connexion en silence.
- **HL9** — Les durées sont celles de Keycloak, sans changement du socle : le jeton doit servir au moins une fois tous les 30 jours et n'a pas de durée maximale. Après plus de 30 jours sans réseau, il faut se reconnecter au retour du réseau.
- **HL10** — **Session expirée** au retour du réseau, que ce soit par expiration ou parce que le compte a été désactivé :
  - l'écran de connexion s'affiche ;
  - la copie locale et les créations en attente restent sur le téléphone, mais ne sont plus montrées ;
  - quand le **même** utilisateur (même `sub`) se reconnecte, les créations en attente partent, puis la copie est remplacée.
- **HL11** — **Déconnexion volontaire** : elle efface la connexion et tout le contenu local, créations en attente comprises (avertissement en HL25).
- **HL12** — **Un autre utilisateur se connecte** sur le téléphone : le contenu de l'utilisateur précédent est effacé avant de charger celui du nouvel utilisateur. S'il reste des créations en attente, un avertissement les annonce d'abord (HL26).
- **HL13** — **Compte désactivé** : les données restent cachées sur le téléphone. Elles ne s'effacent que si un autre utilisateur se connecte ou si l'application est désinstallée.
- **HL14** — Sans réseau, le téléphone n'apprend rien : on consulte la copie jusqu'au retour du réseau.

### Création rapide hors ligne (ticket 05)

- **HL15** — Le formulaire est le même en ligne et hors ligne :
  - **avec du réseau**, la création part aussitôt, et un refus s'affiche dans le formulaire, comme aujourd'hui ;
  - **sans réseau**, ou si l'envoi échoue faute de réseau, l'action est gardée sur le téléphone avec le message « Action enregistrée sur le téléphone ; elle sera envoyée au retour du réseau. » / *"Action saved on the phone; it will be sent when the network is back."*
- **HL16** — Hors ligne, les initiatives proposées sont celles de la copie qui ne sont pas archivées et où mon dernier rôle connu est propriétaire ou contributeur (`canCreateActionIn`, règle inchangée). Aucune tâche n'est suggérée hors ligne : je choisis la tâche dans le BABOK.
- **HL17** — Une **création en attente** apparaît tout de suite dans « Mes actions », à sa place habituelle :
  - elle porte la marque « En attente d'envoi » / *"Waiting to be sent"* à la place de la référence ;
  - sa fiche montre ce qui a été saisi : initiative (code et nom au moment de la saisie), titre, tâche, statut de départ, et moi comme responsable ;
  - on peut créer plusieurs actions de suite ;
  - une création en attente ne se modifie ni ne se supprime sur le téléphone.
- **HL18** — **Envoi sans doublon** :
  - le téléphone donne lui-même l'identifiant de l'action ;
  - si le serveur reçoit deux fois la même création (même identifiant, même auteur), il renvoie l'action déjà créée, sans doublon ni refus ;
  - un 401 (connexion expirée) n'est pas un refus : on applique HL10 ;
  - un serveur indisponible ou une erreur interne n'est pas un refus non plus : la création reste en attente et repart au prochain retour du réseau ou au prochain rafraîchissement.
- **HL19** — Au retour du réseau, les créations partent une par une, dans l'ordre de saisie. Le refus de l'une n'arrête pas les suivantes.
- **HL20** — **Refus** : trois textes, qui remplacent les quatre du ticket 05 (choix du 04.12.2026 : l'API ne révèle pas à un non-membre qu'une initiative existe). L'initiative est rappelée par son code et son nom au moment de la saisie.

  | Réponse du serveur | Texte |
  |---|---|
  | Accès retiré, ou initiative supprimée (introuvable) | « Vous n'avez plus accès à l'initiative {initiative}, ou elle a été supprimée. » / *"You no longer have access to initiative {initiative}, or it has been deleted."* |
  | Rôle passé à lecteur | « Vous n'avez plus le droit de créer une action dans l'initiative {initiative}. » / *"You can no longer create actions in initiative {initiative}."* |
  | Initiative archivée | « L'initiative {initiative} a été archivée. » / *"Initiative {initiative} has been archived."* |
  | Tout autre refus, en principe impossible : titre ou tâche invalide, ou identifiant déjà pris par une autre action | « Le serveur a refusé cette action. » / *"The server refused this action."* |

  L'action refusée quitte le téléphone. Rien n'est proposé à nouveau automatiquement : l'avis rappelle le titre et l'initiative pour qu'on recrée l'action.
- **HL21** — Je suis responsable et auteur de l'action. Les dates de création et de mise à jour sont celles où le serveur la reçoit. Une action créée hors ligne ne déclenche aucune alerte.

### État hors ligne à l'écran (maquette retenue, variante B, ticket 06)

Les textes, en français et en anglais, sont ceux du [ticket 06](issues/06-maquette-etat-hors-ligne.md). Les pluriels s'accordent dans les deux langues.

- **HL22** — **Pastille** dans l'en-tête, à gauche de la langue, seulement s'il y a quelque chose à signaler :
  - hors ligne : nuage barré et « Hors ligne » ;
  - en ligne, avec des créations en attente ou un refus non lu : nuage et « En ligne » ;
  - un compteur donne le nombre de créations en attente et de refus non lus ;
  - s'il n'y a qu'une nouvelle version à signaler : nuage et compteur à 1 ;
  - en ligne, sans rien à signaler : pas de pastille.

  Un appui ouvre la feuille « Synchronisation ». Elle montre l'état, la date de la dernière synchronisation et les créations en attente (ou « Tout est envoyé. »). Une partie « Application » donne « version x » et, s'il y a lieu, la nouvelle version avec son lien « Télécharger ». La feuille se ferme par « Fermer ».
- **HL23** — **Retour du réseau avec refus** : une fenêtre « {n} action non créée » liste chaque refus (« « {titre} » · {initiative} » et sa raison, HL20). Elle indique aussi le nombre d'actions envoyées. Elle reste affichée jusqu'à « Compris ».
- **HL24** — **Fonctions disponibles en ligne seulement** : hors ligne, elles restent visibles mais grisées, avec une phrase d'explication :
  - le formulaire de création d'une initiative ;
  - le filtre sur une initiative archivée dans « Mes actions » (HL3).
- **HL25** — **Déconnexion** : l'avertissement « Se déconnecter ? » ne s'affiche que s'il reste des créations en attente. Il en donne le nombre et propose « Annuler » ou « Se déconnecter et les perdre ». Sinon, pas de confirmation.
- **HL26** — **Autre utilisateur** : la fenêtre « Effacer les données de l'utilisateur précédent ? » donne le nombre de créations en attente, sans le nom de l'utilisateur précédent. Elle propose « Annuler » (retour à l'écran de connexion, sans connexion) ou « Effacer et continuer ».
- **HL27** — **Première ouverture** :
  - sans connexion et sans réseau : l'écran de connexion affiche « La connexion demande du réseau. Réessayez une fois connecté à Internet. » ;
  - connecté, mais copie vide : « Rien sur ce téléphone pour l'instant », avec « Vos actions et vos initiatives se chargeront au retour du réseau. »
- **HL28** — **Session expirée** (HL10) : l'écran de connexion affiche « Votre session a expiré » et « Reconnectez-vous pour retrouver vos actions. ». S'il reste des créations en attente, il ajoute « {n} actions attendent d'être envoyées : elles partiront après votre reconnexion. »

### Distribution et version (ticket 04, ADR-0031 proposé)

- **HL29** — Le premier lot vise Android seul. Les BA reçoivent un APK installé, qui ne parle qu'au serveur de production. L'application de développement (development build, [ticket 19](issues/19-development-build-android.md)) reste réservée au développement et aux validations de tickets ; elle remplace Expo Go, où la connexion ne revient pas dans l'application ([ticket 18](issues/18-connexion-du-mobile-dans-expo-go.md), décision de la responsable du 04.12.2026).
- **HL30** — L'agent construit l'APK signé sur le poste de développement Windows, sans compte Expo ni EAS. Il le construit seulement quand le mobile a changé, et le dépose sur le serveur de production. L'APK se télécharge à une adresse publique fixe, `https://<serveur ACTA>/mobile/acta.apk`, que la responsable transmet aux BA.
- **HL31** — L'APK se réinstalle par-dessus l'ancien, sans perdre la copie ni les créations en attente.
- **HL32** — Identifiant de paquet : `fr.socle_eagtasq.acta_mobile`, définitif. La clé de signature reste hors du dépôt, sur le poste de développement, et la responsable en garde une sauvegarde dans son gestionnaire de mots de passe.
- **HL33** — Numéro de version (ADR-0031) :
  - l'APK porte le numéro de la version `deployer.sh` avec laquelle il a été déposé ;
  - le serveur expose le numéro du dernier APK publié ;
  - le mobile affiche « version x », ou « version local » dans l'application de développement ;
  - il annonce une nouvelle version seulement si le dernier APK publié a un numéro plus élevé que le sien ;
  - pas de comparaison sans réseau, en « version local », ni si aucun APK n'est publié ;
  - une ancienne version n'est jamais bloquée.
- **HL34** — Validations : chaque ticket se valide dans l'application de développement (HL29). L'APK installé se valide une fois avant chaque déploiement qui change le mobile.

### Retrait de PowerSync (ADR-0030)

- **HL35** — Sont retirés d'ACTA :
  - `powersync/` ;
  - `mobile/src/powersync.ts` et `mobile/src/OfflineInitiatives.tsx` ;
  - `OFFLINE_MODE` / `EXPO_PUBLIC_HORS_LIGNE` ;
  - les modules `@powersync/react-native` et `@op-engineering/op-sqlite` ;
  - le service `powersync` et le profil `mobile-hors-ligne` de `compose.yaml` ;
  - les variables `POWERSYNC_*` de `.env.example`.

  Le socle n'est pas modifié.

## Conséquences pour l'API

- **Création d'une action** : elle accepte un identifiant fourni par le téléphone, et reconnaît un second envoi (HL18).
- **Raisons de refus** : elles sont distinguées dans la réponse.
  - Introuvable (404) : inchangé. Un non-membre n'apprend pas que l'initiative existe.
  - Rôle insuffisant : un 403.
  - Initiative archivée : un 403 avec un code propre, que le téléphone reconnaît.
- **Dernier APK publié** : son numéro est lisible sans connexion (HL33).

Aucune nouvelle table et aucune permission nouvelle. Rien à ajouter à `scripts/roles/`, sauf un cas qui vérifie que le second envoi d'un autre utilisateur avec le même identifiant est refusé.

## Documentation à écrire

**`INSTALL.md`** (pour l'agent et l'administrateur) :
- retirer l'option `--hors-ligne` de l'étape 3 et `mobile-hors-ligne` de `COMPOSE_PROFILES` ;
- ajouter le dépôt de l'APK et de son numéro sur le serveur, à faire pour une version qui change le mobile. Préciser où il est rangé, et qu'il est conservé d'un déploiement à l'autre ;
- ajouter la garde de la clé de signature : emplacement sur le poste, sauvegarde par la responsable, et conséquence d'une clé perdue (pas de mise à jour sans désinstaller, donc perte des créations en attente).

**`docs/guide-mobile.md`** (nouveau, en français, pour les BA, transmis par la responsable avec l'adresse de l'APK) :
- télécharger et installer l'APK hors Play Store (autoriser une fois l'installation), puis installer une nouvelle version par-dessus ;
- ce qui fonctionne sans réseau, et ce qui demande du réseau ;
- les créations en attente sont perdues à la déconnexion, et quand un autre utilisateur se connecte sur le téléphone ;
- après plus de 30 jours sans réseau, il faut se reconnecter, et les créations en attente partent ensuite ;
- le numéro du mobile peut être inférieur à celui du web (ADR-0031).

## Cas limites passés

Chaque règle a été passée à [`docs/agents/cas-limites-du-cadrage.md`](../../docs/agents/cas-limites-du-cadrage.md). Les cas qui s'appliquent sont tranchés ainsi :

| Cas limite | Où c'est tranché |
|---|---|
| Valeur absente | Copie vide à la première ouverture : HL27. Aucun APK publié, ou « version local » : HL33. Pas de réseau à la connexion : HL27. |
| Valeur par défaut vide | Aucune nouvelle variable de `.env`. Les variables `POWERSYNC_*` sont retirées (HL35). |
| Effacement | Déconnexion : HL11 et HL25. Autre utilisateur : HL12 et HL26. Désinstallation : HL13. Initiative supprimée ou accès retiré : HL5 et HL20. Archivage : HL3. |
| Retour en arrière | Une création en attente ne s'annule pas : HL17. Redéploiement d'un serveur plus ancien : HL33 et ADR-0031 (pas d'invitation à installer un APK plus ancien). Initiative désarchivée avant l'envoi : la création passe normalement. |
| Remplacement d'une valeur en service | Clé de signature : HL32 et `INSTALL.md`. Un APK faux se corrige par un nouvel APK, avec un numéro plus élevé. |
| Rôles | Propriétaire et contributeur créent, lecteur consulte : HL16. Rôle changé à l'insu du téléphone : HL20. Initiative archivée : HL3 et HL20. Compte désactivé : HL10 et HL13. |
| Travail en cours | Envoi interrompu par la perte du réseau : HL18 (second envoi reconnu). Rafraîchissement après l'envoi : HL4. Initiative retirée de la copie alors qu'une création attend encore : sa fiche garde le code et le nom saisis (HL17). |
| Procédures existantes | `INSTALL.md` étape 3 et `COMPOSE_PROFILES`, `.env.example`, `compose.yaml` : HL35 et « Documentation à écrire ». |

## Questions tranchées pendant la rédaction (04.12.2026)

1. **Refus « accès retiré » et « initiative supprimée »** : un seul texte, car l'API ne les distingue pas (HL20).
2. **Numéro de l'APK** : le mobile se compare au numéro du dernier APK publié, et non à celui du serveur (HL33, ADR-0031).
3. **Initiatives archivées** : leur code et leur nom restent sur le téléphone, sans leurs actions (HL3).
4. **Guide des BA** : nouveau `docs/guide-mobile.md`.

## Tickets

Créés le 04.12.2026. La copie locale passe avant la connexion gardée, qui agit sur elle (copie cachée, effacement). Les tickets 11 et 12 sont indépendants.

| Ticket | Règles | Bloqué par |
|---|---|---|
| [11 — Retrait de l'ébauche PowerSync](issues/11-retrait-de-l-ebauche-powersync.md) | HL35 | — |
| [12 — API : création sans doublon, raisons de refus et dernier APK publié](issues/12-api-creation-sans-doublon-et-refus.md) | HL18, HL20, HL21, HL33 | — |
| [13 — Copie locale et consultation hors ligne](issues/13-copie-locale-et-consultation-hors-ligne.md) | HL1 à HL7, HL11, HL24, HL27 | 11 |
| [14 — Connexion gardée sans réseau](issues/14-connexion-gardee-sans-reseau.md) | HL8 à HL14, HL26 à HL28 | 13 |
| [15 — Créations en attente](issues/15-creations-en-attente.md) | HL15 à HL21, HL23 | 12, 14 |
| [16 — Pastille, feuille « Synchronisation » et déconnexion](issues/16-pastille-synchronisation-et-deconnexion.md) | HL22, HL25 | 15 |
| [17 — APK, version et publication](issues/17-apk-version-et-publication.md) | HL29 à HL34, ADR-0031 | 16 |
