# Ce que PowerSync permet pour le périmètre retenu

Type: research
Status: resolved
Label: wayfinder:research

## Question

Avec la version de PowerSync Open Edition épinglée dans `compose.yaml` (`journeyapps/powersync-service:1.27.1`) et le SDK `@powersync/react-native` de `mobile/package.json`, comment obtenir le périmètre fixé sur la [carte](../map.md) ? Établir les faits suivants, à partir de la documentation officielle et du dépôt de PowerSync :

1. **Sélection des données** : les règles de synchronisation (ou les *sync streams*, si cette version les propose) peuvent-elles exprimer « les actions dont je suis responsable, hors initiatives archivées, dans les initiatives dont je suis membre » ? Peuvent-elles aussi exprimer les éléments liés de la fiche : parties prenantes, besoins et exigences rattachés, noms des membres ? Quelles limites (jointures, sous-requêtes, paramètres) et quels contournements ?
2. **Retrait** : quand je perds l'accès à une initiative, quand elle est archivée ou quand l'action change de responsable, les données quittent-elles le téléphone à la synchronisation suivante ? Le retrait vaut-il aussi pour une suppression ?
3. **Déconnexion** : comment effacer toute la réplique locale (par exemple `disconnectAndClear`) ? Que deviennent les écritures en attente non encore remontées ?
4. **Création hors ligne** : identifiant créé sur le téléphone, puis envoi par `uploadData` vers l'API. Comment afficher l'action avant que le serveur lui attribue sa référence (A-nn) ? Comment le refus (4xx) et la remontée de la version serveur se passent-ils ?
5. **Permissions** : le compte `<app>_powersync` a BYPASSRLS. Quelles pratiques recommandées pour que les règles reproduisent fidèlement les permissions, et comment les tester ?
6. **Prérequis** : `wal_level=logical` et publication sur PostgreSQL, mémoire nécessaire, effets d'une montée de version du service ou du SDK.
7. **Contenu riche** : la description d'une action est du JSON Tiptap (ADR-0019). Y a-t-il une limite de taille ou de type de colonne ?

## Réponse

Recherche du 04.12.2026 sur le service 1.27.1. La note complète, avec ses sources et un brouillon de règles sur les vraies tables (non essayé sur un service démarré), se trouve sur la branche jetable `research/capacites-powersync`, fichier `.scratch/hors-ligne-mobile/research/01-capacites-powersync.md`.

1. **Sélection** : faisable avec les *Sync Streams* (`edition: 3`), qui acceptent les sous-requêtes, les jointures simples et `auth.user_id()`. Ils refusent `LEFT JOIN`, `NOT IN (SELECT …)` et toute notion de « maintenant ». Les *Sync Rules* et la clé `sync_rules:` de l'ébauche actuelle sont dépréciées.
2. **Retrait** : une ligne qui sort du filtre (changement de responsable, suppression, perte d'accès, archivage) est retirée à la synchronisation suivante. Rien ne bouge tant qu'une écriture attend d'être envoyée, ni sur un téléphone qui ne se reconnecte plus.
3. **Déconnexion** : `disconnectAndClear()` vide tout, file d'envoi comprise. Les créations non remontées sont alors perdues.
4. **Création hors ligne** : l'identifiant est créé sur le téléphone. La ligne du serveur, avec sa référence, remplace ensuite la ligne locale. En cas de refus, la ligne disparaît à la synchronisation suivante. Avant la remontée, l'action n'a pas de référence.
5. **Permissions** : PowerSync recommande BYPASSRLS ; les règles doivent reproduire seules la RLS. On peut les tester dans `tester-roles.sh` avec les jetons Keycloak de test.
6. **Prérequis** : `wal_level=logical` est déjà réglé dans le socle (PostgreSQL 17). Les 512 Mo correspondent au profil « développement » de PowerSync. Une montée de version peut migrer le stockage au démarrage.
7. **Contenu riche** : la limite est de 15 Mo par ligne. La description Tiptap ne pose aucun problème.

**Constats sur ACTA** :
- La table `action` n'existe plus : c'est `ticket` avec `type='action'`, et la référence a la forme `<CODE>-AC-001`.
- La publication PostgreSQL ne couvre que `initiative` et `initiative_member`.
- L'API génère elle-même l'identifiant de l'action et ne gère pas une création envoyée deux fois. Une nouvelle tentative après une réponse perdue serait présentée à tort comme un refus.
- L'ébauche `mobile/src/powersync.ts` abandonne aussi les écritures refusées par un 401 : un jeton expiré ferait perdre une création.
- `max_slot_wal_keep_size` n'est pas réglé : si PowerSync reste arrêté, le disque du serveur peut se remplir.
- Le compte `<app>_powersync` lit toutes les tables, y compris les identifiants des fournisseurs de connexion.
