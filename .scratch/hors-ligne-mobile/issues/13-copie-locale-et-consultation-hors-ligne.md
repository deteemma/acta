# 13: Copie locale et consultation hors ligne

**What to build:** Le téléphone garde une copie locale de mes actions, de leur fiche, de la liste des initiatives, du BABOK et des types de tickets. Sans réseau, on consulte « Mes actions », la fiche d'une action et la liste des initiatives à partir de cette copie. Les fonctions disponibles en ligne seulement restent visibles, mais grisées.

**Blocked by:** 11 — Retrait de l'ébauche PowerSync ; 19 — Development build Android

**Status:** done (validé par la responsable fonctionnelle le 05.12.2026)

Règles : [spécification](../spec.md) HL1 à HL7, HL11 (effacement du contenu), HL24, HL27 (copie vide) ; [ADR-0030](../../../docs/adr/0030-hors-ligne-mobile-par-copie-locale.md) ; maquette du [ticket 06](06-maquette-etat-hors-ligne.md).

- [x] Stockage avec un module inclus dans Expo Go (SDK 58), sans module natif en plus (ADR-0030, décision 6). Lire `mobile/AGENTS.md` et la documentation Expo de la version installée.
- [x] Contenu de la copie (HL2, HL3) :
  - mes actions des initiatives non archivées, tous statuts, avec leur fiche ;
  - la liste des initiatives, les archivées avec leur code, leur nom et la marque « Archivée », mais sans leurs actions ;
  - le BABOK et les types de tickets.
- [x] Remplacement en entier à l'ouverture si le réseau est là, au retour du réseau, en tirant l'écran, et après chaque création réussie. Pas de rafraîchissement périodique (HL4). Ce qui manque à la nouvelle réponse quitte le téléphone (HL5).
- [x] Un rafraîchissement qui échoue laisse la copie intacte.
- [x] Date de la dernière synchronisation enregistrée, pour la feuille « Synchronisation » du ticket 16 (HL6).
- [x] Sans réseau, « Mes actions », sa fiche et la liste des initiatives s'affichent depuis la copie, filtres de statut et d'initiative compris.
- [x] Hors ligne, deux fonctions restent visibles mais grisées, avec leur phrase en français et en anglais (HL24) :
  - le formulaire de création d'une initiative ;
  - le filtre sur une initiative archivée.
- [x] Connecté avec une copie vide et sans réseau : « Rien sur ce téléphone pour l'instant » et « Vos actions et vos initiatives se chargeront au retour du réseau. » (HL27).
- [x] La déconnexion efface toute la copie (HL11). L'avertissement de déconnexion viendra au ticket 16.
- [x] Validation dans l'application de développement (HL34), en mode avion : ouverture, consultation, puis retour du réseau et rafraîchissement.

## Commentaires

### 05.12.2026 — Réalisation

- Règles de la copie dans `shared/src/offline-copy.ts` (testées) : contenu (`buildOfflineCopy`, sans les actions des initiatives archivées), relecture pour son seul utilisateur (`readOfflineCopy`, d'après le `sub` du jeton), filtre grisé hors ligne (`initiativeFilterNeedsNetwork`). Textes `offline.*` dans `shared/src/i18n.ts`.
- Stockage : un fichier JSON dans le dossier de documents de l'application, par `expo-file-system` (`mobile/src/offline-store.ts`). La nouvelle copie s'écrit à côté, puis prend la place de l'ancienne : une écriture interrompue laisse l'ancienne intacte.
- Réseau : `expo-network` (`mobile/src/network.ts`). Les deux modules sont inclus dans Expo Go (décision 6 de l'ADR-0030), mais `expo-network` n'était pas encore dans « ACTA dev » : elle est reconstruite et réinstallée pour ce ticket.
- Données affichées (`mobile/src/phone-data.ts`) : en ligne, la réponse complète de l'API, actions des initiatives archivées comprises (le filtre sur une initiative archivée fonctionne comme avant) ; la copie enregistrée en est tirée. Hors ligne, la copie.
- La fiche d'une action vient de ces données ; juste après une création, avant la fin du rafraîchissement, elle est lue à l'API.
- Limite connue jusqu'au ticket 14 : la connexion ne survit pas à une relance de l'application. Une relance sans réseau ramène donc à l'écran de connexion ; la consultation hors ligne se valide en coupant le réseau application ouverte.

Points d'interprétation, confirmés par la responsable le 05.12.2026 :

1. **« Après chaque création réussie »** (HL4) : compris pour une action **et** pour une initiative créée en ligne.
2. **Liste des initiatives** : une initiative archivée y porte désormais la marque « Archivée » à côté du rôle (HL3), en ligne comme hors ligne.
3. **Relecture des initiatives au changement d'onglet** : retirée, puisqu'elle n'est pas l'un des quatre moments de HL4.
4. **Filtre sur une initiative archivée posé en ligne**, puis perte du réseau : le filtre revient à « Toutes les initiatives ».
5. **Échec d'un rafraîchissement** : le message d'erreur ne s'affiche qu'avec du réseau ; sans réseau, la copie reste affichée sans message (la pastille du ticket 16 signalera l'état hors ligne).

### 05.12.2026 — Revue

Corrigé :
- hors ligne, l'écran montre exactement le contenu de la copie, même si la réponse complète est encore en mémoire (HL3, HL7) ;
- une déconnexion pendant l'écriture d'une copie l'efface, sans effacer celle d'une reconnexion du même utilisateur ;
- la déconnexion a lieu même si l'effacement du fichier échoue ;
- premier chargement en échec avec du réseau : le message d'erreur s'affiche, sans roue de chargement sans fin.

Laissé pour la suite :
- au retour du réseau, le rafraîchissement part tout de suite ; l'envoi préalable des créations en attente (HL4) se branche au ticket 15 ;
- fiche d'une action tout juste créée, ouverte au moment où le réseau tombe, avant le rafraîchissement : elle reste vide. Le ticket 15 change ce parcours (création gardée sur le téléphone).

### 05.12.2026 — Validation par la responsable fonctionnelle

- « ACTA dev » reconstruite (module `expo-network`) et réinstallée sur le téléphone de la responsable.
- En mode avion, application ouverte : « Mes actions » et ses filtres, la fiche, la liste des initiatives et les fonctions grisées fonctionnent. Au retour du réseau, la liste se rafraîchit seule, puis en tirant l'écran.
- Les cinq points d'interprétation ci-dessus sont acceptés.
- Ticket validé.
