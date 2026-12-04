# Carte : le hors-ligne mobile d'ACTA

Label: wayfinder:map

## Destination

Une `spec.md` du premier lot hors-ligne, prête à découper en tickets. Les deux lignes « à définir » de `CONTEXT.md` (périmètre du hors-ligne, données présentes sur le téléphone) sont remplies. Un ADR est proposé seulement si un vrai arbitrage le justifie.

## Notes

- **Domaine** : le mobile d'ACTA (« Mes actions », fiche d'une action, création rapide, liste des initiatives). Glossaire : `CONTEXT.md`.
- **Skills à consulter** : `grilling` et `domain-modeling` pour chaque ticket d'échange ; `research` pour les recherches ; `prototype` pour les maquettes. Lire `mobile/AGENTS.md` avant toute question sur Expo.
- **Cadre technique** : ADR-0001 (le serveur est la source de vérité, pas de hors-ligne sur le web), non négociable. ADR-0004 (PowerSync auto-hébergé, écritures par l'API NestJS, « le dernier qui écrit gagne » champ par champ, écriture refusée signalée sur le téléphone) : la responsable a ouvert, le 04.12.2026, la question de son remplacement pour ACTA par une copie locale simple. Le ticket « PowerSync ou copie locale simple pour le premier lot » en décide, et ce remplacement passerait par un nouvel ADR.
- **Situation de référence** : un atelier chez un client, sans réseau. On consulte ses actions, on en note de nouvelles, et tout remonte au retour du réseau.
- **Cadre fixé au démarrage (04.12.2026, responsable fonctionnelle)** :
  - un premier lot, limité aux fonctions **déjà présentes** sur le mobile ;
  - sur le téléphone : « Mes actions » (celles dont je suis responsable) avec leur fiche complète (parties prenantes, besoins, exigences, description) ; pas les actions des autres membres ;
  - les actions des initiatives archivées restent hors du téléphone ; le filtre qui les affiche reste disponible en ligne seulement ;
  - création rapide d'une action possible hors ligne ; un refus du serveur au retour du réseau abandonne l'action et prévient l'utilisateur ;
  - liste des initiatives consultable hors ligne ; la création d'une initiative reste disponible en ligne seulement ;
  - hors-ligne toujours actif dans l'application, sans option ;
  - tout le contenu local est effacé à la déconnexion ; une initiative quitte le téléphone à la synchronisation suivante si j'en perds l'accès ou si elle est archivée ;
  - ce que l'utilisateur voit de l'état hors ligne se décide sur une maquette.
- **Faits constatés le 04.12.2026** :
  - le mobile fonctionne aujourd'hui en ligne (Expo Go) ; la fiche d'une action y est en lecture seule ;
  - l'ébauche PowerSync du socle (`powersync/powersync.yaml`, `mobile/src/powersync.ts`) ne synchronise que les initiatives et leurs membres ; elle n'est pas utilisée ;
  - le service `powersync` (image 1.27.1) est sous le profil Compose `mobile-hors-ligne`, que la production n'active pas (`COMPOSE_PROFILES=assistant`) ;
  - PowerSync exige un *development build* : l'application ne tourne plus dans Expo Go ;
  - la création rapide propose des tâches selon que l'initiative a déjà des actions ou non (`suggestTasks`, `hasActions`).
- **Règles de CLAUDE.md** : ne jamais inventer de règle de gestion ; les ADR 0001 à 0011 ne se modifient pas, on propose un nouvel ADR.

## Décisions prises

<!-- une ligne par ticket résolu : [titre](lien) : résumé -->

- [Ce que PowerSync permet pour le périmètre retenu](issues/01-capacites-powersync.md) :
  - le périmètre est faisable avec les Sync Streams, qui remplacent les Sync Rules dépréciées de l'ébauche ;
  - les lignes sortent du téléphone à la synchronisation suivante ;
  - la déconnexion efface aussi les créations non remontées ;
  - les permissions sont à reproduire dans les règles et à tester ;
  - à corriger dans tous les cas : création non idempotente dans l'API, 401 traité comme un refus, publication limitée à deux tables, slot de réplication sans limite de disque, compte de réplication qui lit toutes les tables.
- [Options pour installer ACTA mobile sans Expo Go](issues/03-options-d-installation.md) :
  - Android peut se construire sous Windows sans compte, ou par EAS (15 constructions gratuites), puis se distribuer par APK ou par Google Play (25 $) ;
  - l'iPhone exige un compte Apple à 99 $ par an et EAS ;
  - EAS Update évite la plupart des réinstallations ;
  - une construction vise un seul serveur ;
  - vérification Android des APK installés hors magasin en 2027.

## Zones floues

- **Permissions sur le téléphone** (si PowerSync est retenu) : le compte de réplication de PowerSync contourne la RLS, donc les règles de synchronisation doivent reproduire seules l'ADR-0006. Un ADR pourrait le justifier, et `scripts/tester-roles.sh` devrait peut-être le vérifier. À préciser après la recherche sur PowerSync.
- **Données de référence** : les noms des tâches et techniques BABOK, les noms des membres et parties prenantes affichés sur la fiche. Faut-il les recopier, et sous quelle forme ? Faut-il seulement les éléments liés à mes actions, ou ceux de toutes mes initiatives actives ? Que faire des auteurs qui ont quitté l'initiative ?
- **Création envoyée deux fois** : quelle que soit la voie choisie, une création remontée après une réponse perdue ne doit être ni doublée ni annoncée comme refusée. Cela touche l'API, à préciser avec la création rapide.
- **Données anciennes** : combien de temps le téléphone peut rester sans synchroniser avant que ses données soient jugées trop vieilles, et ce qu'il faut afficher dans ce cas.
- **iPhone** : on ne sait pas encore si le premier lot vise Android seulement.
- **Mise en production** : activer le profil `mobile-hors-ligne`, la mémoire de PowerSync sur le serveur et la documentation d'`INSTALL.md`. Ces points se préciseront une fois l'état du serveur connu.

## Hors périmètre

- **Modifier une action hors ligne** (statut, échéance…) : nouvelle fonction du mobile ; suite possible, décision du 04.12.2026.
- **Créer une initiative hors ligne** : reste en ligne pour éviter les codes en double (décision du 04.12.2026).
- **Nouvelles fonctions du mobile** (pages, tickets, besoins, exigences, assistant) : chantier distinct.
- **Actions des autres membres sur le téléphone** : écarté au démarrage (04.12.2026).
- **Hors-ligne sur le web** : exclu par l'ADR-0001.
