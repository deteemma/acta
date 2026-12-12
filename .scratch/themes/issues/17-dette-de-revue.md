# 17: Dette de revue du chantier des thèmes

**Blocked by:** —

**Status:** needs-triage

Remarques de revue laissées sans correction, une ligne par remarque.

| Fichier | Remarque | Ticket |
|---|---|---|
| `CONTEXT.md` | « Bulle d'aide » et « Ce qui est attendu de vous » n'ont pas d'entrée au glossaire : leurs noms de code (`helpTips`, `expectedOfYou`) ne sont fixés nulle part. À reprendre avec le glossaire du ticket 16. Corrigé au ticket 16 (entrées validées le 12.12.2026). | 10 |
| `api/migrations/0057_reglages_de_la_personne.sql` | En base, la politique de lecture de `app_user` laisse un membre d'une même initiative lire la ligne d'un autre, donc aussi ses deux réglages. L'API ne montre que les siens. Tranché le 11.12.2026 par la responsable : lecture admise, il suffit que chacun ne modifie que les siens ; rien à faire. | 10 |
| `shared/src/schemas.ts`, `api/src/users/users.service.ts` | Les deux réglages voyagent toujours ensemble (DTO, `select`, `set`) : un sous-objet les regrouperait. Laissé tel quel, deux booléens ne le justifient pas encore. | 10 |
| `web/src/journey-screen.tsx` | La page provisoire d'un thème écrit son fil d'Ariane à la main (`code · nom`, puis « Parcours ») au lieu de passer par `DataScreen`, qui forme déjà le libellé de la racine : deux endroits à retoucher si ce format change. Corrigé au ticket 11 (`useTreeCrumbs`, `data-screen.tsx`). | 09, 11 |
| `web/src/journey-screen.tsx` | Les liens du thème 1 (« Fiche de l'initiative », « Équipe », TH21) sont codés dans l'écran (`place === 1`) et non dans la définition des thèmes de `shared/themes.ts`. Laissé tel quel : une seule règle, propre à un seul thème. | 11 |
| `shared/src/themes.ts` | `ADAPTIVE_THEMES` (thèmes 3, 5, 6, 8) doit rester aligné sur les clés `theme.adaptive.{n}` ; le typage refuse une clé manquante et un test fixe la liste, mais un champ de `ThemeDefinition` serait plus parlant. | 11 |
| `shared/src/themes.ts`, `shared/src/screens.ts`, `web/src/journey-screen.tsx` | La recherche d'un thème par son numéro dans `JOURNEY_THEMES` revient en trois endroits ; un accesseur `themeDefinition(n)` les réunirait. | 11 |
| `web/src/journey-screen.tsx` | `useItemRows` retrouve référence, titre et statut par sorte, comme l'arborescence le fait pour ses nœuds : à rapprocher si un troisième écran en a besoin. Noms : `themeExpectedText` sert aussi à « Ce que vous trouvez ici » ; `themeNeighbours` en anglais britannique, quand le code écrit `color`. | 11 |
| `web/src/journey-screen.tsx` | Tant que le référentiel n'est pas chargé, une tâche BABOK du thème montre sa section sans son nom (la maquette masquait la ligne) ; état passager. | 11 |
| `web/src/App.tsx` | Si l'enregistrement du repli de « Ce qui est attendu de vous » ou de l'interrupteur « Bulles d'aide » échoue, il est ignoré en silence : le choix ne vaut que pour la session (comme la langue, `i18n.tsx`). | 11, 14 |
| `web/src/App.tsx` | « Bulles activées par défaut » se lit aussi dans le web (`me.helpTipsEnabled !== false`), en plus de la valeur par défaut de la colonne : seulement pour un serveur d'avant les thèmes, qui n'envoie pas le champ (ADR-0031). | 14 |
| `shared/src/help-tips.ts` | `FIXED_ENTRIES` réunit les entrées hors de l'arborescence et les nœuds fixes de l'arborescence ; `fixedEntryHelpTip` ne fait que restreindre le type de `fixedTip`. Laissé tel quel : une seule table des textes fixes. | 14 |
| `web/src/initiative-tree.tsx` | Sur une ligne, les gestionnaires de la bulle (`tip.pointer`) précèdent ceux du glisser-déposer (`dragProps`) : sans conflit aujourd'hui (seulement `onDrag*`), mais un futur `onPointer*` dans `dragProps` remplacerait celui de la bulle sans bruit. | 14 |
| `shared/src/help-tips.ts` | `initiativeIndicators` rend un couple ordonné (approche, puis Extension Agile) et un seul type d'état mêle les deux notions, pourtant indépendantes ; un objet `{ approach, agileExtension }` serait plus parlant. Laissé tel quel : l'ordre est celui de TH33 et l'état sert aussi de clé des textes. | 15 |
| `shared/src/help-tips.ts` | Le champ `hint` de `HelpTip` (dernière phrase de la bulle) ne sert qu'aux deux icônes. | 15 |
| `shared/src/screens.ts` | La liste des tickets ouverte depuis un thème a son adresse (`…/tickets/all/{type}`) ; si la personne change ensuite les filtres, l'adresse ne suit pas, et un rechargement rétablit le filtre du thème. | 11 |
| `web/src/actions.tsx` (`TaskOptions`), `web/src/ticket-screen.tsx` | Revue d'ensemble (ticket 16) : deux petites conditions de TH23 sont écrites dans le web, sans passer par `@app/shared` (CODING_STANDARDS, « règle recopiée ») : la liste déroulante filtre les tâches du thème (`taskIds.includes`), alors que `restrictTaskChoice` ne restreint que les suggestions ; le type proposé d'un ticket n'est retenu que s'il figure parmi les types (`types.includes(proposedType)`). | 12 |
| `shared/src/themes.ts`, `shared/src/screens.ts`, `shared/src/help-tips.ts`, `web/src/journey-screen.tsx` | Revue d'ensemble (ticket 16) : le même aiguillage sur la sorte d'élément (partie prenante, besoin, exigence, scénario, page, tickets) revient en six endroits (`themeContents`, `themeAddition`, `themeFullList`, `treeNodeHelpTip`, `useItemRows`, `addDialog`) ; une sorte de plus obligerait à les retoucher tous. Une table par sorte les réunirait. | 11, 12, 14 |
| `web/src/journey-screen.tsx` | Revue d'ensemble (ticket 16) : `ThemeSection` et `ThemePreviewGroup` répètent l'en-tête de section avec son nombre et la ligne référence, titre, statut ; `openNode` est défini deux fois. | 11, 13 |
| `shared/src/screens.ts` | Revue d'ensemble (ticket 16) : `initialTicketFilters` (filtres de tickets) loge dans le module des adresses ; sa place serait plutôt `tickets.ts`. | 11 |
| `web/src/help-tips.tsx` | Revue d'ensemble (ticket 16) : `TIP_WIDTH_REM = 18` recopie la largeur de `.help-tip` de `styles.css` ; à garder alignés à la main. | 14 |
| `shared/src/themes.ts` | Revue d'ensemble (ticket 16) : `DESIGN_PAGE_TEMPLATE_ID` recopie l'identifiant du modèle « Conception » livré par la migration 0026 ; aucun test ne relie les deux. | 08 |
| `.scratch/themes/spec.md` | Revue d'ensemble (ticket 16) : TH39 dit que « l'API ne change que pour les deux réglages de la personne », alors que la décision « Données » fait aussi renvoyer, par la liste des pages, la tâche et le modèle de chaque page (ajout sans retrait, sans effet sur le mobile). La contradiction est dans la spécification, pas dans le code. | 08 |
| `CONTEXT.md` | Revue d'ensemble (ticket 16) : « Hors des thèmes » (`outside`) et « Liste au passage » n'ont pas d'entrée au glossaire, comme « Bulle d'aide » et « Ce qui est attendu de vous » ; à trancher par la responsable (ticket 16). Corrigé au ticket 16 (entrées validées le 12.12.2026). | 16 |
