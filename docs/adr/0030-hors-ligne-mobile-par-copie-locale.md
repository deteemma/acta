# ADR-0030 — Hors-ligne mobile d'ACTA par copie locale, sans PowerSync

- **Statut** : accepté (validé par la responsable fonctionnelle le 04.12.2026)
- **Date** : 2026-12-04
- **Remplace pour ACTA** : ADR-0004 (sans le modifier ; il reste la règle du socle pour les autres applications)

## Contexte

Le premier lot hors-ligne d'ACTA se limite à deux usages du mobile : consulter
« Mes actions » (avec leur fiche) et la liste des initiatives, et créer une
action par la création rapide. Modifier une action hors ligne est hors
périmètre (cadrage du 04.12.2026, `.scratch/hors-ligne-mobile/map.md`).

L'ADR-0004 impose PowerSync. Pour ACTA, cela demanderait :

- des règles de synchronisation qui reproduisent seules les permissions de
  l'ADR-0006, car le compte de réplication contourne la RLS et lit toutes les
  tables, y compris les identifiants des fournisseurs de connexion ;
- un service de plus en production (profil `mobile-hors-ligne`, adresse
  publique, mémoire), un slot de réplication à borner et une publication à
  élargir ;
- une application construite hors d'Expo Go.

Or l'API renvoie déjà, en un appel, « Mes actions » avec toute leur fiche
(parties prenantes, besoins, exigences, noms des personnes, initiative et son
archivage).

Options envisagées :

- **PowerSync** (ADR-0004) : utile si les écritures hors ligne s'élargissent,
  coûteux pour le périmètre actuel.
- **Copie locale de la dernière réponse de l'API** : retenue.

## Décision

1. Le téléphone garde une **copie locale** des réponses de l'API : mes actions
   des initiatives non archivées, tous statuts confondus et avec leur fiche ; la
   liste des initiatives ; le référentiel BABOK et les types de tickets.
2. La copie est **remplacée en entier** à chaque rafraîchissement : à
   l'ouverture de l'application si le réseau est là, au retour du réseau
   (après l'envoi des créations en attente), quand l'utilisateur tire l'écran
   pour actualiser, et après chaque création réussie. Aucun rafraîchissement
   à intervalle régulier.
3. Une action ou une initiative absente de la nouvelle réponse quitte le
   téléphone ; les actions d'une initiative archivée ne sont pas gardées.
4. Les **créations faites hors ligne** attendent sur le téléphone et partent
   par l'API, dans l'ordre, au retour du réseau. Le serveur reste seul juge
   des règles métier et des permissions (ADR-0001, ADR-0006). Leurs règles
   détaillées se fixent dans le cadrage.
5. La copie n'a **pas de durée de validité** : elle reste consultable sans
   limite, avec la date de la dernière synchronisation affichée.
6. Le stockage local utilise un module **inclus dans Expo Go** ; aucun module
   natif supplémentaire.
7. L'ébauche PowerSync est **retirée d'ACTA** : `powersync/powersync.yaml`,
   `mobile/src/powersync.ts`, `mobile/src/OfflineInitiatives.tsx`, les modules
   `@powersync/react-native` et `@op-engineering/op-sqlite`, le service
   `powersync` et le profil `mobile-hors-ligne`. Le socle n'est pas modifié.

## Conséquences

- Les permissions ne sont définies qu'à un endroit, l'API ; rien de plus à
  tester dans `scripts/tester-roles.sh`.
- Le serveur de production ne change pas : le hors-ligne se livre avec une
  version d'ACTA.
- L'application peut encore tourner dans Expo Go ; la façon de la distribuer
  aux BA se décide à part.
- Une modification faite sur le serveur n'apparaît sur le téléphone qu'au
  rafraîchissement suivant ; une action modifiée ailleurs peut donc paraître
  ancienne hors ligne.
- L'API doit accepter sans doublon une création envoyée deux fois (réponse
  perdue) : correction à faire quelle que soit la voie.
- Si les écritures hors ligne s'élargissent un jour (modifier une action),
  le passage à PowerSync réécrira la couche de lecture du mobile ; la file
  des créations, la création sans doublon et les écrans de l'état hors ligne
  se gardent.

> Rappel : un ADR accepté n'est jamais modifié de sa propre initiative. Pour le
> faire évoluer, on propose un nouvel ADR et on attend une validation explicite.
