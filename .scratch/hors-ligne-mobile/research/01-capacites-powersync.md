# Ce que PowerSync permet pour le périmètre du hors-ligne mobile

Recherche pour le ticket `.scratch/hors-ligne-mobile/issues/01-capacites-powersync.md` (04.12.2026).

**Versions visées** :
- service `journeyapps/powersync-service:1.27.1` (`compose.yaml`). Le tag v1.27.1 embarque `@powersync/service-sync-rules` **0.44.0** ([package.json du tag](https://raw.githubusercontent.com/powersync-ja/powersync-service/v1.27.1/packages/sync-rules/package.json)) ;
- SDK `@powersync/react-native` **2.3.3**, qui dépend de `@powersync/common` 2.4.0 et `@powersync/shared-internals` 1.4.0 (`pnpm-lock.yaml` ; sources lues dans les paquets npm de ces versions exactes).

**Conventions** :
- **[Fait]** : vérifié dans la documentation officielle ou le code source cité ;
- **[Code ACTA]** : constaté dans le dépôt ;
- **[Supposition]** : déduit, à vérifier sur le service démarré.

---

## 0. Trois constats préalables sur le dépôt

1. **[Code ACTA]** **La table `action` n'existe plus.** La migration `0018_ticket_et_passage_de_l_action.sql` l'a renommée en `ticket`, avec une colonne `type` (`'action'`, `'question'`, `'risk'`…). D'autres tables ont aussi changé :
   - `action_need` est devenue `ticket_need` (colonne `ticket_id`) ;
   - `action_requirement` est devenue `ticket_requirement` ;
   - `action_stakeholder` garde son nom, mais sa colonne s'appelle maintenant `ticket_id`.

   La référence d'une action a la forme `<CODE>-AC-001` (par exemple `ACTA-AC-007`), et non `A-nn`. Le déclencheur `enforce_ticket_rules` l'attribue à l'insertion.
2. **[Code ACTA]** **La publication ne couvre que deux tables.** `0002_publication_powersync.sql` publie seulement `initiative` et `initiative_member`. Il faudra une migration `ALTER PUBLICATION powersync ADD TABLE …` pour chaque table à répliquer.
3. **[Code ACTA]** **L'API génère elle-même l'identifiant.** `api/src/actions/actions.service.ts` fait `const id = randomUUID()`, et `createActionSchema` (`shared/src/actions.ts`) n'accepte pas d'`id`. Une création hors ligne exige que l'API accepte l'identifiant créé sur le téléphone (voir §4).

---

## 1. Sélection des données

### 1.1 Sync Rules ou Sync Streams ?

- **[Fait]** Les *Sync Rules* (`bucket_definitions:`), utilisées par l'ébauche actuelle `powersync/powersync.yaml`, sont **dépréciées**. La version 1.27.1 affiche un avertissement non bloquant : « Add a non-fatal deprecation warning to Sync Rules (Phase 2) » ([release v1.27.1](https://github.com/powersync-ja/powersync-service/releases/tag/v1.27.1) ; [CHANGELOG sync-rules 0.44.0](https://raw.githubusercontent.com/powersync-ja/powersync-service/main/packages/sync-rules/CHANGELOG.md)). Elles continuent de fonctionner ([migration](https://docs.powersync.com/sync/streams/migration)).
- **[Fait]** Les *Sync Streams* exigent un service **v1.20.0 ou plus** et un SDK React Native **v1.25.0 ou plus**, donc 1.27.1 et 2.3.3 conviennent ([migration](https://docs.powersync.com/sync/streams/migration)). PowerSync les a déclarés GA en mai 2026 ([changelog mai 2026](https://powersync.com/blog/powersync-changelog-may-2026)).
- **[Fait]** `config: edition: 3` active le nouveau compilateur de streams, apparu dans sync-rules 0.32.0. Les CTE globales (`with:`) sont arrivées en 0.34.0. La version 0.44.0 embarquée par 1.27.1 contient les deux ([CHANGELOG sync-rules](https://raw.githubusercontent.com/powersync-ja/powersync-service/main/packages/sync-rules/CHANGELOG.md)).
- **[Fait]** Dans la configuration du service 1.27.1, la clé à utiliser est `sync_config:` (`path` ou `content`). La clé `sync_rules:` est marquée « Deprecated. Use sync_config instead. » ([PowerSyncConfig.ts @ v1.27.1](https://raw.githubusercontent.com/powersync-ja/powersync-service/v1.27.1/packages/types/src/config/PowerSyncConfig.ts)).
- **[Fait]** Un stream marqué `auto_subscribe: true` se synchronise dès la connexion, comme les anciennes règles. Sans ce réglage, l'application doit s'abonner au stream (`db.syncStream(nom).subscribe()`) ([migration](https://docs.powersync.com/sync/streams/migration) ; `syncStream()` existe dans `@powersync/common` 2.4.0, `src/client/CommonPowerSyncDatabase.ts`).

**Recommandation** : écrire les règles du premier lot directement en Sync Streams (édition 3) plutôt que de prolonger `bucket_definitions`.

### 1.2 Ce que le langage permet (Sync Streams)

**[Fait]** Ce qui est autorisé ([Writing Queries](https://docs.powersync.com/sync/streams/queries) ; [Supported SQL](https://docs.powersync.com/sync/supported-sql)) :
- `WHERE … IN (SELECT …)`, y compris imbriqué ;
- `JOIN` / `INNER JOIN` avec une égalité simple, en ne sélectionnant les colonnes que d'une seule table ;
- CTE globales `with:`, plusieurs requêtes par stream (`queries:`) ;
- `=`, `!=`, `<`, `IS NULL`, `AND`, `OR`, `NOT` simple, `CASE` ;
- `auth.user_id()`, qui renvoie le `sub` du JWT.

**[Fait]** Ce qui est interdit :
- `LEFT JOIN` et autres jointures externes ;
- `GROUP BY`, `ORDER BY`, `LIMIT`, `UNION` ;
- les colonnes de deux tables dans une même jointure ;
- `NOT IN (SELECT …)` ;
- les fonctions non déterministes (pas de « maintenant ») ;
- une CTE qui en référence une autre.

**[Fait]** Règles imposées aux colonnes ([Data queries](https://docs.powersync.com/usage/sync-rules/data-queries)) :
- chaque ligne doit avoir une colonne `id` de type texte ;
- un `uuid` est envoyé comme texte, et une clé composée se recrée avec `a || ':' || b AS id`.

**[Fait]** Limites ([Bucket count](https://docs.powersync.com/sync/streams/bucket-count) ; [Performance and limits](https://docs.powersync.com/resources/performance-and-limits)) :
- un *bucket* est créé par valeur distincte de paramètre ; deux filtres multiplient leurs nombres de buckets ;
- 1 000 buckets au plus par connexion, et 1 000 résultats de sous-requêtes au plus par utilisateur (avant dédoublonnage), sinon erreur `PSYNC_S2305` ;
- ces limites se règlent avec `api.parameters.max_buckets_per_connection` et `max_parameter_query_results` ([PowerSyncConfig.ts @ v1.27.1](https://raw.githubusercontent.com/powersync-ja/powersync-service/v1.27.1/packages/types/src/config/PowerSyncConfig.ts)).

### 1.3 Réponse

- **Oui** pour « les actions dont je suis responsable, hors initiatives archivées, dans les initiatives dont je suis membre ». C'est un filtre sur `ticket.type`, `ticket.assignee_id = auth.user_id()` et `initiative_id IN (sous-requête membres × non archivées)`.
- **Oui** pour les parties prenantes, besoins, exigences et noms des membres, mais le grain pose question :
  - **(a) Seulement les éléments liés à mes actions** : la clé du bucket devient l'identifiant de chaque action ou de chaque élément lié, donc un bucket par action. Le nombre de buckets grandit avec le nombre d'actions et se rapproche de la limite de 1 000. [Supposition fondée sur la page *Bucket count*, cas « many-to-many joins ».]
  - **(b) Tous les éléments des initiatives actives où je suis membre** : un bucket par initiative, partagé entre les requêtes d'un même stream. C'est simple et sobre en buckets, mais cela met sur le téléphone plus que la fiche de mes actions. Ce n'est pas une fuite de droits : la RLS permet déjà à tout membre de lire toutes les parties prenantes, besoins et exigences de l'initiative (`has_initiative_role(initiative_id, 'reader')`).

  **À trancher par la responsable** : le choix entre (a) et (b) touche le périmètre fonctionnel (« la fiche complète de mes actions »). Je ne tranche pas.
- **Noms des membres** : `app_user` n'a pas d'`initiative_id`. Il faut donc passer par une sous-requête sur `initiative_member`, ce qui donne un bucket par personne [Supposition, même page]. Les auteurs (`created_by`, `updated_by`, `assigned_by`) qui ont quitté l'initiative ne seraient pas couverts, alors que la RLS (`appears_in_my_tickets`) les laisse lisibles en ligne.

### 1.4 Brouillon de configuration (à valider sur le service démarré)

À placer sous `sync_config: content: |` (ou `path:`) dans `powersync/powersync.yaml`. Il suppose l'option (b) pour les éléments liés, et une migration qui ajoute les tables à la publication.

```yaml
config:
  edition: 3

# CTE globale : mes initiatives non archivées.
# [Supposition] Une CTE contenant une sous-requête imbriquée est acceptée ;
# sinon, recopier la sous-requête dans chaque stream.
with:
  my_active_initiatives: |
    SELECT id FROM initiative
    WHERE archived_at IS NULL
      AND id IN (SELECT initiative_id FROM initiative_member WHERE user_id = auth.user_id())

streams:
  # Liste des initiatives (lecture hors ligne) et leurs équipes. Un bucket par initiative active.
  initiatives:
    auto_subscribe: true
    queries:
      - SELECT id, code, name, description, analysis_approach, start_date, planned_end_date,
               archived_at, created_by, created_at, updated_at
        FROM initiative WHERE id IN my_active_initiatives
      - SELECT initiative_id || ':' || user_id AS id, initiative_id, user_id, role, is_team_ba
        FROM initiative_member WHERE initiative_id IN my_active_initiatives
      # Option (b) : éléments rattachés, même clé initiative_id, donc mêmes buckets.
      - SELECT id, initiative_id, name, kind, roles, influence, interest, contact, notes, user_id
        FROM stakeholder WHERE initiative_id IN my_active_initiatives
      - SELECT id, initiative_id, reference, title, nature, description
        FROM need WHERE initiative_id IN my_active_initiatives
      - SELECT id, initiative_id, reference, title, statement, type, subtype, status, parent_id
        FROM requirement WHERE initiative_id IN my_active_initiatives

  # Mes actions : un bucket par initiative active (1 valeur d'utilisateur × N initiatives).
  my_actions:
    auto_subscribe: true
    query: |
      SELECT id, initiative_id, type, reference, title, description, status, task_id, technique_id,
             agile_technique_id, assignee_id, assigned_by, assigned_at, due_date, epic_id,
             created_by, created_at, updated_by, updated_at
      FROM ticket
      WHERE type = 'action' AND assignee_id = auth.user_id()
        AND initiative_id IN my_active_initiatives

  # Liens de mes actions. [Supposition] La clé du bucket sera ticket_id (un bucket
  # par action) ; à mesurer. Variante plus sobre : synchroniser tous les liens de
  # l'initiative dans le stream « initiatives », filtrés côté téléphone par jointure
  # sur mes actions.
  my_action_links:
    auto_subscribe: true
    queries:
      - SELECT ticket_id || ':' || stakeholder_id AS id, initiative_id, ticket_id, stakeholder_id
        FROM action_stakeholder
        WHERE ticket_id IN (SELECT id FROM ticket WHERE type = 'action' AND assignee_id = auth.user_id()
                            AND initiative_id IN my_active_initiatives)
      - SELECT ticket_id || ':' || need_id AS id, initiative_id, ticket_id, need_id
        FROM ticket_need
        WHERE ticket_id IN (SELECT id FROM ticket WHERE type = 'action' AND assignee_id = auth.user_id()
                            AND initiative_id IN my_active_initiatives)
      - SELECT ticket_id || ':' || requirement_id AS id, initiative_id, ticket_id, requirement_id
        FROM ticket_requirement
        WHERE ticket_id IN (SELECT id FROM ticket WHERE type = 'action' AND assignee_id = auth.user_id()
                            AND initiative_id IN my_active_initiatives)

  # Noms des membres de mes initiatives actives. [Supposition] Un bucket par personne.
  members:
    auto_subscribe: true
    query: |
      SELECT id, display_name, email FROM app_user
      WHERE id IN (SELECT user_id FROM initiative_member WHERE initiative_id IN my_active_initiatives)

  # Référentiels (création rapide hors ligne) : buckets globaux, sans paramètre.
  reference_data:
    auto_subscribe: true
    queries:
      - SELECT id, ... FROM babok_task          # colonnes à reprendre de 0009
      - SELECT id, ... FROM babok_technique
      - SELECT id, ... FROM agile_technique     # 0035
      - SELECT code AS id, ... FROM ticket_type  # 0029
      - SELECT type || ':' || code AS id, ... FROM ticket_status
```

**Ce qui ne passe pas, ou reste à vérifier** :
- **Plusieurs requêtes dans un stream** : chaque requête de `queries:` doit avoir des « parameter inputs compatibles » [Fait, page Writing Queries]. Si le service refuse de mélanger dans `my_action_links` les requêtes sur `ticket_id` et dans `reference_data` des tables sans paramètre, il faut les séparer en plusieurs streams.
- **Pas de colonnes de deux tables** : on ne peut pas renvoyer par exemple le nom de l'initiative avec l'action. Les jointures se font dans SQLite, sur le téléphone.
- **Pas de `NOT IN (SELECT …)`** : impossible d'écrire « sauf les initiatives archivées » sous cette forme. Le brouillon utilise donc `archived_at IS NULL` dans la sous-requête, ce qui est autorisé.
- **Pas de « maintenant »** : un filtre sur l'échéance relative au jour courant est impossible côté serveur.
- **Auteurs partis de l'initiative** : leurs noms (créateur, auteur de la dernière modification) manquent, et une jointure externe vers `app_user` est impossible. Il faut soit les recopier ailleurs, soit afficher l'identifiant.
- **Types convertis** [Fait, [Types](https://docs.powersync.com/sync/types)] :
  - `uuid`, `enum`, `date` et `timestamptz` arrivent en `text` ;
  - les tableaux (`stakeholder.roles`) arrivent en texte contenant un tableau JSON ;
  - les booléens (`is_team_ba`) arrivent en `integer` 0/1.
- **Validation de la syntaxe** : rien de ce brouillon n'a été validé contre le service. À faire avec `powersync validate` de la [CLI](https://docs.powersync.com/tools/cli), ou en démarrant le profil `mobile-hors-ligne` en local : les erreurs indiquent la position fautive depuis la v1.20.0 ([changelog février 2026](https://powersync.com/blog/powersync-changelog-february-2026.md)).

---

## 2. Retrait des données du téléphone

- **[Fait] Une ligne qui ne correspond plus au filtre** (l'action change de responsable, est supprimée, ou son initiative est supprimée en cascade) produit une opération `REMOVE` dans le bucket. La ligne disparaît du téléphone quand elle a quitté **tous** les buckets qui la portaient ([Protocol](https://docs.powersync.com/architecture/powersync-protocol)). Une suppression en base se retire donc comme un changement de responsable.
- **[Fait] Un bucket qui disparaît** (perte d'accès à l'initiative, initiative archivée) est supprimé localement à la prochaine synchronisation. Le client Rust supprime les buckets « tracked locally but not in the checkpoint » (`track_checkpoint`, puis `delete_buckets`), ainsi que les `removed_buckets` d'un `checkpoint_diff` ([streaming_sync.rs](https://raw.githubusercontent.com/powersync-ja/powersync-sqlite-core/main/crates/core/src/sync/streaming_sync.rs), branche `main` ; [Supposition] la version embarquée par le SDK 2.3.3 se comporte de même).
- **[Supposition, propre à PostgreSQL]** Les suppressions en cascade (`ON DELETE CASCADE`) sont publiées ligne par ligne dans la réplication logique. Elles déclenchent donc bien des `REMOVE`.
- **Réserves** :
  - **[Fait] Écritures en attente** : le téléphone n'applique aucun nouveau point de synchronisation tant que sa file d'envoi n'est pas vide ([Consistency](https://docs.powersync.com/architecture/consistency) : « While mutations are present in the upload queue, the client does not advance to a new checkpoint »). Une action créée hors ligne et bloquée retarde donc aussi le retrait des initiatives archivées.
  - **[Fait] Téléphone qui ne se reconnecte pas** : aucun retrait n'est possible. Un stream `auto_subscribe` n'a pas de durée de vie ; seule la `ttl` s'applique, et seulement aux streams auxquels l'application s'abonne elle-même (`SyncStreamSubscribeOptions.ttl`, `@powersync/common` 2.4.0 `src/client/sync/sync-streams.ts`).
  - **[Fait] Table retirée de la publication ou supprimée** : PowerSync ne le détecte pas, et les données déjà répliquées peuvent rester ([Implementing schema changes](https://docs.powersync.com/maintenance-ops/implementing-schema-changes)). Il faut retirer la table des streams.

## 3. Déconnexion

- **[Fait]** `db.disconnectAndClear(options?)` ferme la connexion puis exécute `SELECT powersync_clear(flags)` ([`BasePowerSyncDatabase.ts` de `@powersync/shared-internals` 1.4.0](https://registry.npmjs.org/@powersync/shared-internals/-/shared-internals-1.4.0.tgz)). D'après la documentation du code (`CommonPowerSyncDatabase.ts`, `@powersync/common` 2.4.0), c'est la méthode prévue « when logging out » ; la base reste interrogeable mais vide.
- **[Fait]** Options :
  - `clearLocal` (vrai par défaut) vide aussi les tables locales ;
  - `soft: true` garde des copies internes pour resynchroniser plus vite le même utilisateur. Le code avertit qu'il ne faut l'employer que si « it's not a security issue that old data could be reconstructed ». **Pour ACTA : ne pas utiliser `soft`.**
- **[Fait] Les écritures en attente sont perdues.** `powersync_clear` exécute sans condition `DELETE FROM ps_crud` (la file d'envoi), ainsi que `ps_oplog`, `ps_buckets`, toutes les tables `ps_data__*` et les abonnements ([view_admin.rs](https://raw.githubusercontent.com/powersync-ja/powersync-sqlite-core/main/crates/core/src/view_admin.rs)).
- **Conséquence** : une action créée hors ligne et pas encore envoyée disparaît définitivement à la déconnexion.
  - Le SDK permet de savoir s'il reste des envois : `db.getUploadQueueStats()` (compte) ou `getNextCrudTransaction()` [Fait, `CommonPowerSyncDatabase.ts`].
  - **À trancher par la responsable** : que faire à la déconnexion si des créations attendent (avertir, bloquer, ou effacer quand même) ? C'est une règle de gestion.

## 4. Création hors ligne

**[Fait] Le parcours** :
1. Le téléphone insère la ligne dans sa table locale (`ticket`) avec un UUID généré sur place ; `expo-crypto` est déjà installé. Les opérations d'une même transaction locale forment une transaction dans la file ([Write path](https://docs.powersync.com/handling-writes/write-path/concepts)).
2. `uploadData` reçoit une opération `PUT` qui porte l'`id` et les colonnes saisies, puis appelle l'API.
3. Après l'envoi, le client demande un *write checkpoint* (`/write-checkpoint2.json`, `AbstractStreamingSyncImplementation.ts`) et attend que la synchronisation l'ait atteint.
4. Il remplace alors sa copie par celle du serveur ([Write path](https://docs.powersync.com/handling-writes/write-path/concepts)).

L'API écrit de façon synchrone dans la même base, donc les *write checkpoints* par défaut suffisent. Les *custom write checkpoints* ne sont de toute façon proposés qu'en édition Enterprise ou Cloud ([Custom write checkpoints](https://docs.powersync.com/handling-writes/custom-write-checkpoints)).

**Afficher l'action avant sa référence** :
- **[Code ACTA + Supposition]** Tant que le serveur n'a pas répondu, la colonne locale `reference` reste vide (le déclencheur `enforce_ticket_rules` l'attribue à l'insertion en base). L'écran doit donc prévoir un affichage sans référence ; son libellé se décide sur la maquette.
- Après le *write checkpoint*, la ligne du serveur, avec `reference = <CODE>-AC-nnn`, `created_by`, `assigned_*`, etc., remplace la ligne locale **à condition qu'elle entre dans le stream `my_actions`**, c'est-à-dire que j'en sois le responsable. **[Supposition]** C'est le cas si la création rapide m'attribue l'action. Sinon, l'action disparaît du téléphone après l'envoi.

**Refus par le serveur** :
- **[Fait]** Pour abandonner une écriture, `uploadData` appelle `complete()`. La ligne rejetée reste affichée jusqu'à ce que la file soit vide et la synchronisation faite ; elle disparaît alors, puisque le serveur ne la contient pas ([Write path](https://docs.powersync.com/handling-writes/write-path/concepts) ; [Handling write validation errors](https://docs.powersync.com/handling-writes/handling-write-validation-errors)).
- **[Fait]** Si `uploadData` lève une erreur, le SDK renvoie la même transaction indéfiniment, et tout ce qui suit attend derrière ([Client-side integration](https://docs.powersync.com/configuration/app-backend/client-side-integration)). PowerSync recommande que le serveur réponde 2xx avec le motif du refus. Le connecteur d'ACTA traite déjà les 4xx comme des refus, ce qui est équivalent tant que `complete()` est appelé.

**Points de vigilance (code actuel)** :
1. **[Code ACTA] Les 401 sont abandonnés.** `mobile/src/powersync.ts` abandonne **toutes** les réponses 4xx, y compris 401 (jeton expiré, fréquent après une longue période hors ligne), 408 et 429. Une action serait perdue pour un simple jeton périmé. Il faut réessayer sur 401, 408 et 429.
2. **[Fait + Code ACTA] Pas d'idempotence.** Le SDK renvoie toute la transaction après une erreur réseau, « including changes that your write endpoint may already have applied — Make each write safe to repeat » ([Write path](https://docs.powersync.com/handling-writes/write-path/concepts)). Si la première requête a réussi mais que la réponse s'est perdue, le second POST du même `id` heurte la clé primaire. L'API doit alors répondre « déjà créée » sans erreur. Sinon, l'utilisateur serait prévenu d'un refus alors que l'action existe.
3. **[Code ACTA] Pas d'`id` accepté par l'API** : voir §0.3. Le connecteur actuel ne gère d'ailleurs que la table `initiative`, alors que la carte réserve la création d'initiative au mode en ligne.
4. **[Code ACTA] Pas de titre pour prévenir l'utilisateur.** `RejectionListener` ne reçoit que le statut HTTP. Pour dire *quelle* action est abandonnée, il faut lui passer `op.opData.title`.
5. **[Code ACTA + Supposition] Suggestions faussées hors ligne.** La création rapide calcule `hasActions` avec `listActions` (toutes les actions de l'initiative). Hors ligne, le téléphone ne connaît que **mes** actions, donc les suggestions de tâches pourraient différer. Elle a aussi besoin du référentiel BABOK, aujourd'hui chargé par `api.babok()` : il faut le synchroniser ou le mettre en cache. **À trancher par la responsable** si la suggestion doit rester identique hors ligne.

## 5. Permissions

- **[Fait]** Le compte de réplication a BYPASSRLS, et PowerSync le recommande : les Sync Streams assurent le filtrage. La RLS reste l'autorité pour les écritures (qui passent ici par l'API), et les streams « will generally mirror your RLS setup » ([Source DB setup](https://docs.powersync.com/configuration/source-db/setup) ; [RLS and Sync Streams](https://docs.powersync.com/integrations/supabase/rls-and-sync-streams)).
- **[Fait]** Seuls les paramètres `auth.*` sont sûrs (« signed as part of the JWT »). `subscription.parameter()` et `connection.parameter()` viennent du client : ils ne doivent jamais suffire à autoriser ([Parameters](https://docs.powersync.com/sync/streams/parameters)).
- **Pratiques proposées pour ACTA** [Supposition, à faire valider] :
  1. Chaque stream filtre par `auth.user_id()` à travers `initiative_member`, comme `has_initiative_role(…, 'reader')`. Aucun stream ne dépend d'un paramètre d'abonnement.
  2. Réduire les droits du compte `<app>_powersync`. Aujourd'hui, `socle/scripts/ajouter-application.sh` lui donne `GRANT SELECT ON ALL TABLES` et des privilèges par défaut sur toutes les tables futures, y compris celles qui contiennent les identifiants des fournisseurs (`0054_identifiants_des_fournisseurs.sql`). PowerSync admet un `GRANT SELECT` table par table, aligné sur la publication ([Source DB setup](https://docs.powersync.com/configuration/source-db/setup)).
  3. **Tests** : `scripts/roles/commun.mjs` obtient déjà de vrais jetons Keycloak pour les comptes de test. Une section de `tester-roles.sh` pourrait :
     - se connecter au service PowerSync avec ces jetons (point d'entrée `POST /sync/stream`, `AbstractStreamingSyncImplementation.ts`) ;
     - comparer les lignes reçues à celles de `GET /api/actions/mine` et `GET /api/initiatives` pour le même compte ;
     - vérifier les cas archivée, ex-membre, lecteur et responsable changé.

     La documentation propose aussi, en auto-hébergé, un jeton de développement et le *Sync Diagnostics Client* pour une inspection manuelle ([setup guide](https://docs.powersync.com/intro/setup-guide)). La faisabilité d'un client de test en Node dans le conteneur `api` reste à confirmer.

## 6. Prérequis et montées de version

- **[Fait] PostgreSQL** : version 11 ou plus, `wal_level = logical`, publication nommée `powersync`, et un rôle `REPLICATION BYPASSRLS LOGIN` avec SELECT sur les tables publiées. PowerSync utilise un slot de réplication par instance, plus un second pendant le retraitement d'une nouvelle configuration ([Source DB setup](https://docs.powersync.com/configuration/source-db/setup)).
  - **[Code socle]** PostgreSQL 17.12 a déjà `wal_level=logical`, `max_wal_senders=10` et `max_replication_slots=10` (`socle/compose.yaml`).
- **[Fait] Risque disque** : `max_slot_wal_keep_size` vaut -1 par défaut, et un slot peut alors « retain an unlimited amount of WAL » ([PostgreSQL 17](https://www.postgresql.org/docs/17/runtime-config-replication.html)). Un slot inutilisé empêche le nettoyage du WAL ([Postgres maintenance](https://docs.powersync.com/configuration/source-db/postgres-maintenance)).
  - **[Code socle]** `socle/compose.yaml` ne règle pas ce paramètre. Si le service PowerSync s'arrête durablement en production, le disque peut se remplir. À régler avant la mise en production.
- **[Fait] Mémoire** :
  - En développement, PowerSync conseille un conteneur unifié avec 1 vCPU et 512 MiB. En production, il conseille des conteneurs séparés (API : 1 vCPU et 2 GiB ; réplication : 2 vCPU et 4 GiB), comme point de départ, avec `NODE_OPTIONS=--max-old-space-size-percentage=80` ([Deployment architecture](https://docs.powersync.com/maintenance-ops/self-hosting/deployment-architecture)).
  - **[Code ACTA]** ACTA a 512 MiB, `--max-old-space-size=384` et le mode `unified`, soit le profil de développement. **[Supposition]** Cela suffit probablement pour le volume d'ACTA ; à mesurer.
  - **[Fait]** Le stockage sur PostgreSQL utilise la version de stockage 2 seulement ; MongoDB est conseillé à grande échelle (même page).
- **[Fait] Montée de version du service** : certaines versions migrent la base de stockage au démarrage, ce qui peut retarder ce démarrage (même page). Changer les règles déclenche un retraitement complet, avec un second slot pendant ce temps (Source DB setup).
- **[Fait] Changement de schéma** ([Implementing schema changes](https://docs.powersync.com/maintenance-ops/implementing-schema-changes)) :
  - un renommage de table est traité comme une suppression suivie d'une création ;
  - ajouter, supprimer ou retyper une colonne n'est **pas** détecté : il faut réécrire les lignes pour propager le changement ;
  - un changement de *replica identity* déclenche une nouvelle réplication complète de la table.

  À prévoir dans les migrations d'ACTA qui touchent les tables publiées.
- **[Fait] Montée de version du SDK** : le schéma local n'est qu'une vue sur du JSON, donc aucune migration n'est nécessaire côté téléphone. Une table retirée paraît vide, une colonne retirée vaut `undefined`, et les anciennes versions de l'application doivent rester compatibles ([Implementing schema changes](https://docs.powersync.com/maintenance-ops/implementing-schema-changes)).
  - **[Fait]** `@powersync/react-native` 2.3.3 demande `@op-engineering/op-sqlite` entre 17.1.0 et 19 (peer dependency de son `package.json`) ; ACTA a la 18.2.5.

## 7. Contenu riche (description Tiptap)

- **[Fait]** Une ligne peut peser au plus **15 Mo**, côté source comme après transformation ([Performance and limits](https://docs.powersync.com/resources/performance-and-limits)).
- **[Fait]** `text` arrive en `text`. `json` et `jsonb` arrivent aussi en texte sérialisé ([Types](https://docs.powersync.com/sync/types)).
- **[Code ACTA]** `ticket.description` est un `text` limité à 20 000 caractères (`0010_actions.sql`, contrainte reprise par `ACTION_DESCRIPTION_MAX_LENGTH`). C'est très loin de 15 Mo, et aucune limite de type ne gêne : le JSON Tiptap arrive tel quel, en texte, dans une colonne `column.text`. Il en va de même pour `need.description`, `requirement.statement` et `stakeholder.notes`.

---

## Questions ouvertes pour la responsable fonctionnelle

1. Éléments liés : seulement ceux de mes actions (a), ou tous ceux de mes initiatives actives (b) ? (§1.3)
2. Déconnexion avec des créations non envoyées : avertir, bloquer ou effacer ? (§3)
3. Création rapide hors ligne : faut-il les mêmes suggestions de tâches qu'en ligne, alors que le téléphone ne connaît que mes actions ? (§4.5)
4. Noms des auteurs qui ont quitté l'initiative : nécessaires hors ligne ? (§1.4)
