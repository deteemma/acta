# 17: Dette de revue du chantier des thèmes

**What to build:** Les remarques des revues du chantier des thèmes restées sans correction, pour que la responsable décide de leur sort (corriger, garder, abandonner) au lieu de les voir revenir à la revue suivante.

**Blocked by:** —

**Status:** done (validé par la responsable fonctionnelle le 12.12.2026, sur acta.localhost)

## Remarques

Remarques de revue laissées sans correction, une ligne par remarque. Colonne « Décision » : tri du 12.12.2026.

| Fichier | Remarque | Ticket | Décision (12.12.2026) |
|---|---|---|---|
| `CONTEXT.md` | « Bulle d'aide » et « Ce qui est attendu de vous » n'ont pas d'entrée au glossaire : leurs noms de code (`helpTips`, `expectedOfYou`) ne sont fixés nulle part. À reprendre avec le glossaire du ticket 16. Corrigé au ticket 16 (entrées validées le 12.12.2026). | 10 | Déjà corrigé |
| `api/migrations/0057_reglages_de_la_personne.sql` | En base, la politique de lecture de `app_user` laisse un membre d'une même initiative lire la ligne d'un autre, donc aussi ses deux réglages. L'API ne montre que les siens. Tranché le 11.12.2026 par la responsable : lecture admise, il suffit que chacun ne modifie que les siens ; rien à faire. | 10 | Rien à faire |
| `shared/src/schemas.ts`, `api/src/users/users.service.ts` | Les deux réglages voyagent toujours ensemble (DTO, `select`, `set`) : un sous-objet les regrouperait. Laissé tel quel, deux booléens ne le justifient pas encore. | 10 | Abandonner |
| `web/src/journey-screen.tsx` | La page provisoire d'un thème écrit son fil d'Ariane à la main (`code · nom`, puis « Parcours ») au lieu de passer par `DataScreen`, qui forme déjà le libellé de la racine : deux endroits à retoucher si ce format change. Corrigé au ticket 11 (`useTreeCrumbs`, `data-screen.tsx`). | 09, 11 | Déjà corrigé |
| `web/src/journey-screen.tsx` | Les liens du thème 1 (« Fiche de l'initiative », « Équipe », TH21) sont codés dans l'écran (`place === 1`) et non dans la définition des thèmes de `shared/themes.ts`. Laissé tel quel : une seule règle, propre à un seul thème. | 11 | Garder en dette |
| `shared/src/themes.ts` | `ADAPTIVE_THEMES` (thèmes 3, 5, 6, 8) doit rester aligné sur les clés `theme.adaptive.{n}` ; le typage refuse une clé manquante et un test fixe la liste, mais un champ de `ThemeDefinition` serait plus parlant. | 11 | Corriger |
| `shared/src/themes.ts`, `shared/src/screens.ts`, `web/src/journey-screen.tsx` | La recherche d'un thème par son numéro dans `JOURNEY_THEMES` revient en trois endroits ; un accesseur `themeDefinition(n)` les réunirait. | 11 | Corriger |
| `web/src/journey-screen.tsx` | `useItemRows` retrouve référence, titre et statut par sorte, comme l'arborescence le fait pour ses nœuds : à rapprocher si un troisième écran en a besoin. Noms : `themeExpectedText` sert aussi à « Ce que vous trouvez ici » ; `themeNeighbours` en anglais britannique, quand le code écrit `color`. | 11 | Corriger le nom `themeNeighbours` ; garder en dette le rapprochement de `useItemRows` |
| `web/src/journey-screen.tsx` | Tant que le référentiel n'est pas chargé, une tâche BABOK du thème montre sa section sans son nom (la maquette masquait la ligne) ; état passager. | 11 | Corriger (comme la maquette) |
| `web/src/App.tsx` | Si l'enregistrement du repli de « Ce qui est attendu de vous » ou de l'interrupteur « Bulles d'aide » échoue, il est ignoré en silence : le choix ne vaut que pour la session (comme la langue, `i18n.tsx`). | 11, 14 | Garder en dette |
| `web/src/App.tsx` | « Bulles activées par défaut » se lit aussi dans le web (`me.helpTipsEnabled !== false`), en plus de la valeur par défaut de la colonne : seulement pour un serveur d'avant les thèmes, qui n'envoie pas le champ (ADR-0031). | 14 | Abandonner |
| `shared/src/help-tips.ts` | `FIXED_ENTRIES` réunit les entrées hors de l'arborescence et les nœuds fixes de l'arborescence ; `fixedEntryHelpTip` ne fait que restreindre le type de `fixedTip`. Laissé tel quel : une seule table des textes fixes. | 14 | Abandonner |
| `web/src/initiative-tree.tsx` | Sur une ligne, les gestionnaires de la bulle (`tip.pointer`) précèdent ceux du glisser-déposer (`dragProps`) : sans conflit aujourd'hui (seulement `onDrag*`), mais un futur `onPointer*` dans `dragProps` remplacerait celui de la bulle sans bruit. | 14 | Garder en dette |
| `shared/src/help-tips.ts` | `initiativeIndicators` rend un couple ordonné (approche, puis Extension Agile) et un seul type d'état mêle les deux notions, pourtant indépendantes ; un objet `{ approach, agileExtension }` serait plus parlant. Laissé tel quel : l'ordre est celui de TH33 et l'état sert aussi de clé des textes. | 15 | Abandonner |
| `shared/src/help-tips.ts` | Le champ `hint` de `HelpTip` (dernière phrase de la bulle) ne sert qu'aux deux icônes. | 15 | Abandonner |
| `shared/src/screens.ts` | La liste des tickets ouverte depuis un thème a son adresse (`…/tickets/all/{type}`) ; si la personne change ensuite les filtres, l'adresse ne suit pas, et un rechargement rétablit le filtre du thème. | 11 | Garder en dette |
| `web/src/actions.tsx` (`TaskOptions`), `web/src/ticket-screen.tsx` | Revue d'ensemble (ticket 16) : deux petites conditions de TH23 sont écrites dans le web, sans passer par `@app/shared` (CODING_STANDARDS, « règle recopiée ») : la liste déroulante filtre les tâches du thème (`taskIds.includes`), alors que `restrictTaskChoice` ne restreint que les suggestions ; le type proposé d'un ticket n'est retenu que s'il figure parmi les types (`types.includes(proposedType)`). | 12 | Corriger |
| `shared/src/themes.ts`, `shared/src/screens.ts`, `shared/src/help-tips.ts`, `web/src/journey-screen.tsx` | Revue d'ensemble (ticket 16) : le même aiguillage sur la sorte d'élément (partie prenante, besoin, exigence, scénario, page, tickets) revient en six endroits (`themeContents`, `themeAddition`, `themeFullList`, `treeNodeHelpTip`, `useItemRows`, `addDialog`) ; une sorte de plus obligerait à les retoucher tous. Une table par sorte les réunirait. | 11, 12, 14 | Garder en dette |
| `web/src/journey-screen.tsx` | Revue d'ensemble (ticket 16) : `ThemeSection` et `ThemePreviewGroup` répètent l'en-tête de section avec son nombre et la ligne référence, titre, statut ; `openNode` est défini deux fois. | 11, 13 | Corriger |
| `shared/src/screens.ts` | Revue d'ensemble (ticket 16) : `initialTicketFilters` (filtres de tickets) loge dans le module des adresses ; sa place serait plutôt `tickets.ts`. | 11 | Corriger |
| `web/src/help-tips.tsx` | Revue d'ensemble (ticket 16) : `TIP_WIDTH_REM = 18` recopie la largeur de `.help-tip` de `styles.css` ; à garder alignés à la main. | 14 | Corriger |
| `shared/src/themes.ts` | Revue d'ensemble (ticket 16) : `DESIGN_PAGE_TEMPLATE_ID` recopie l'identifiant du modèle « Conception » livré par la migration 0026 ; aucun test ne relie les deux. | 08 | Corriger (ajouter le test) |
| `.scratch/themes/spec.md` | Revue d'ensemble (ticket 16) : TH39 dit que « l'API ne change que pour les deux réglages de la personne », alors que la décision « Données » fait aussi renvoyer, par la liste des pages, la tâche et le modèle de chaque page (ajout sans retrait, sans effet sur le mobile). La contradiction est dans la spécification, pas dans le code. | 08 | Corriger le texte de TH39 |
| `CONTEXT.md` | Revue d'ensemble (ticket 16) : « Hors des thèmes » (`outside`) et « Liste au passage » n'ont pas d'entrée au glossaire, comme « Bulle d'aide » et « Ce qui est attendu de vous » ; à trancher par la responsable (ticket 16). Corrigé au ticket 16 (entrées validées le 12.12.2026). | 16 | Déjà corrigé |

## Commentaires

### 12.12.2026 — Tri

> *This was generated by AI during triage.*

Les 24 remarques ont été vérifiées dans le code ce jour. Quatre sont déjà réglées (glossaire deux fois, fil d'Ariane, lecture des réglages en base). Les vingt autres sont encore vraies. La recherche d'un thème par son numéro revient en quatre endroits, et non trois.

**Décisions de la responsable fonctionnelle (12.12.2026) :** toutes les recommandations du tri sont acceptées telles quelles.

- **Corriger** : les conditions de TH23 dans `@app/shared` ; un accès unique à la définition d'un thème par son numéro ; les thèmes adaptatifs comme champ de la définition d'un thème ; l'en-tête de section en double et `openNode` défini deux fois ; `initialTicketFilters` dans le module des tickets ; la largeur de la bulle en un seul endroit ; un test qui relie l'identifiant du modèle « Conception » à sa migration ; le nom `themeNeighbours` → `themeNeighbors` ; la ligne d'une tâche BABOK masquée tant que le référentiel n'est pas chargé, comme la maquette ; le texte de TH39.
- **Garder en dette** : les liens du thème 1 écrits dans l'écran ; le rapprochement de `useItemRows` avec l'arborescence (à reprendre si un troisième écran en a besoin) ; l'ordre des gestionnaires de la bulle et du glisser-déposer ; l'échec silencieux de l'enregistrement des deux réglages (même comportement que la langue) ; l'adresse de la liste des tickets qui ne suit pas les filtres ; la table par sorte d'élément (à reprendre si une sorte d'élément s'ajoute, comme la table par sorte d'envoi du mobile le 08.12.2026). Ces remarques restent dans ce ticket : une revue qui les retrouve ne les rapporte pas de nouveau.
- **Abandonner** : le sous-objet des deux réglages, la lecture de « bulles activées par défaut » dans le web, `FIXED_ENTRIES` et `fixedEntryHelpTip`, le couple ordonné de `initiativeIndicators`, le champ `hint`. Voir [`.out-of-scope/remarques-de-revue-des-themes.md`](../../../.out-of-scope/remarques-de-revue-des-themes.md).

Statut : `ready-for-agent` pour les corrections ci-dessous. Une fois ces corrections validées, le ticket pourra passer à `done` ; les remarques gardées en dette resteront consignées ici.

## Agent Brief

**Category:** enhancement
**Summary:** Corriger dix remarques de revue du chantier des thèmes : neuf sans effet visible, une qui masque une ligne passagère comme la maquette, plus une correction du texte de la spécification.

**Current behavior:**

1. Deux conditions de TH23 sont écrites dans le web au lieu de `@app/shared` : la liste déroulante des tâches, ouverte depuis un thème, ne propose que les tâches du thème (le web filtre lui-même, alors que `restrictTaskChoice` ne restreint que les suggestions) ; le type proposé d'un ticket créé depuis un thème n'est retenu que s'il figure parmi les types disponibles (sinon le premier type).
2. La définition d'un thème est retrouvée par son numéro, en parcourant `JOURNEY_THEMES`, à plusieurs endroits (module des thèmes, module des adresses, écran d'un thème).
3. Les thèmes qui ont la phrase « En approche adaptative… » (3, 5, 6, 8) forment une liste à part, `ADAPTIVE_THEMES`, hors de `ThemeDefinition`.
4. Dans l'écran d'un thème, la section d'un thème et le groupe de l'aperçu répètent le même en-tête (titre et nombre) et la même ligne d'élément (référence, titre, statut) ; la fonction qui ouvre un nœud est définie deux fois.
5. `initialTicketFilters` (filtres de départ de la liste des tickets) est rangé dans le module des adresses.
6. La largeur de la bulle d'aide (18 rem) est écrite dans la feuille de style et recopiée dans le code qui place la bulle.
7. `DESIGN_PAGE_TEMPLATE_ID` recopie l'identifiant du modèle de page « Conception » livré par une migration ; aucun test ne relie les deux.
8. La fonction qui donne le thème précédent et le suivant s'appelle `themeNeighbours` (anglais britannique), alors que le code suit l'orthographe américaine.
9. Tant que le référentiel BABOK n'est pas chargé, une tâche du thème s'affiche avec sa section mais sans son nom.
10. TH39, dans la spécification des thèmes, dit que l'API ne change que pour les deux réglages de la personne. Or la liste des pages de l'initiative renvoie aussi la tâche et le modèle de chaque page (décision « Données » de la même spécification).

**Desired behavior:**

1. Les deux conditions sont des fonctions de `@app/shared`, testées, que le web appelle : choix des tâches proposées dans la liste déroulante depuis un thème, et type de ticket retenu au départ. Le comportement visible ne change pas.
2. Un seul accesseur de `@app/shared` (par exemple `themeDefinition(n)`) rend la définition d'un thème à partir de son numéro ; tous les endroits qui la cherchaient l'utilisent.
3. Le fait qu'un thème ait la phrase adaptative est un champ de `ThemeDefinition`. Le typage continue de garantir qu'un thème marqué adaptatif a son texte `theme.adaptive.{n}`, et les thèmes concernés restent 3, 5, 6 et 8.
4. L'en-tête de section et la ligne d'élément sont un seul composant chacun, partagé par la section d'un thème et le groupe de l'aperçu ; la fonction qui ouvre un nœud n'est définie qu'une fois. L'affichage ne change pas.
5. `initialTicketFilters` est rangé dans le module partagé des tickets ; il reste exporté par `@app/shared` sous le même nom.
6. La largeur de la bulle n'est écrite qu'à un endroit (par exemple une variable CSS que le code lit). La bulle garde la même largeur et la même position.
7. Un test échoue si l'identifiant de `DESIGN_PAGE_TEMPLATE_ID` ne correspond plus à celui du modèle « Conception » livré par les migrations.
8. La fonction s'appelle `themeNeighbors`.
9. Tant que le référentiel BABOK n'est pas chargé, la ligne de la tâche n'est pas affichée (comme dans la maquette) ; elle apparaît, avec son nom, dès qu'il est chargé.
10. TH39 dit que l'API change pour les deux réglages de la personne et que la liste des pages renvoie aussi la tâche et le modèle de chaque page, le tout ajouté sans rien retirer et sans effet sur le mobile.

**Key interfaces:**

- `ThemeDefinition` : nouveau champ qui marque un thème adaptatif ; `ADAPTIVE_THEMES` disparaît.
- `themeDefinition(n: ThemeNumber)` (nom indicatif) : nouvel accesseur exporté par `@app/shared`.
- `themeNeighbours` renommé `themeNeighbors`.
- `initialTicketFilters` : même signature, nouveau module.
- Deux nouvelles fonctions de `@app/shared` pour les conditions de TH23 (noms libres, en anglais), à côté de `restrictTaskChoice`.

**Acceptance criteria:**

- [ ] Le web ne filtre plus lui-même les tâches d'un thème ni ne vérifie lui-même le type de ticket proposé : il appelle les deux fonctions de `@app/shared`, chacune couverte par un test unitaire.
- [ ] Hors de l'accesseur et des tests, aucun code ne cherche plus un thème par son numéro dans `JOURNEY_THEMES`.
- [ ] `ADAPTIVE_THEMES` n'existe plus ; les thèmes 3, 5, 6 et 8, et eux seuls, affichent la phrase « En approche adaptative… ».
- [ ] Une seule définition de la fonction qui ouvre un nœud dans l'écran d'un thème ; en-tête de section et ligne d'élément partagés.
- [ ] `initialTicketFilters` est dans le module des tickets de `@app/shared`.
- [ ] La largeur de la bulle d'aide n'est écrite qu'à un endroit.
- [ ] Un test relie `DESIGN_PAGE_TEMPLATE_ID` au modèle « Conception » des migrations.
- [ ] Plus aucune occurrence de `themeNeighbours`.
- [ ] Le texte de TH39 dans `.scratch/themes/spec.md` est corrigé comme ci-dessus.
- [ ] `pnpm lint`, `pnpm --filter @app/shared build && pnpm typecheck` et les tests unitaires (shared, web, API) passent ; `bash scripts/tester-roles.sh` ne signale aucun échec.
- [ ] Vérification sur acta.localhost (image Docker reconstruite) : le Parcours, l'écran d'un thème, son aperçu et les bulles d'aide s'affichent comme avant ; la création d'une action et d'un ticket depuis un thème propose les mêmes tâches et le même type qu'avant ; la phrase adaptative apparaît sur les thèmes 3, 5, 6 et 8.

**Out of scope:**

- Les remarques gardées en dette et les remarques abandonnées (voir les décisions ci-dessus).
- Tout autre changement de texte, de message ou de comportement visible, côté web comme côté mobile.
- Toute autre modification de la spécification que le texte de TH39.

### 12.12.2026 — Réalisation

Branche `dette-de-revue-themes`.

- [x] Conditions de TH23 dans `@app/shared`, chacune testée : `restrictTasks` (tâches de la liste déroulante, à côté de `restrictTaskChoice`) et `initialTicketType` (type retenu à l'ouverture de « Nouveau ticket »).
- [x] Accès unique à un thème par son numéro : `themeDefinition(n)`, avec `isThemeNumber` pour lire le numéro d'une adresse. Plus aucune recherche par numéro dans `JOURNEY_THEMES` hors de l'accesseur.
- [x] `ADAPTIVE_THEMES` remplacé par le champ `adaptive` de `ThemeDefinition` (thèmes 3, 5, 6, 8). Le typage exige toujours le texte `theme.adaptive.{n}` des thèmes marqués ; le test existant fixe la liste.
- [x] Écran d'un thème : en-tête de section (`ThemeGroupHeading`) et ligne d'élément (`ItemRowLabel`) partagés par la section et l'aperçu ; ouverture d'un élément définie une fois (`useOpenThemeItem`, sur `useOpenNode`).
- [x] `initialTicketFilters` et `TicketListFilter` déplacés dans le module des tickets (même nom, toujours exportés par `@app/shared`).
- [x] Largeur de la bulle écrite une seule fois, dans la feuille de style (`--help-tip-width-rem`), et lue par le code qui place la bulle.
- [x] Test de l'API qui relie `DESIGN_PAGE_TEMPLATE_ID` au modèle « Conception » de la migration 0026.
- [x] `themeNeighbours` renommé `themeNeighbors`, de même que le composant et la classe CSS des thèmes voisins.
- [x] Tâches BABOK de « Ce qui est attendu de vous » affichées seulement une fois le référentiel chargé.
- [x] TH39 corrigé dans `.scratch/themes/spec.md`.
- [x] `pnpm lint`, types, tests de `shared` (705), du web et de l'API (43) : tout passe. `bash scripts/tester-roles.sh` : tous les contrôles sont passés. Image Docker reconstruite.
- [x] Validation sur acta.localhost par la responsable fonctionnelle (12.12.2026).
