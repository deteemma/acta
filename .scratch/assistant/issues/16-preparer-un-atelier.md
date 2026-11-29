# 16: Préparer un atelier

**What to build:** Depuis un ticket Action non fermé, le BA demande à l'assistant de l'aider à préparer l'atelier. L'avis se range dans l'onglet « Assistant » du ticket.

**Blocked by:** 12 — Faire le point, de bout en bout

**Status:** done (validé par la responsable fonctionnelle le 29.11.2026)

Règles : [spécification](../spec.md) AS10, AS14, AS17, AS22, AS29. Détail aux tickets [06](06-choix-premier-lot.md) et [07](07-donnees-par-usage.md) ; textes au [ticket 08](08-maquette-du-panneau.md).

- [x] Bouton « Demander à l'assistant » dans l'en-tête d'un ticket Action non fermé, absent sur un ticket fermé ou d'un autre type (AS22).
- [x] Données : partie commune, référentiel BABOK, et l'action avec sa description, ses parties prenantes concernées et ses liens (AS14, ticket 07).
- [x] Instruction « Préparer un atelier » en français et en anglais (AS29).
- [x] Action supprimée avant le passage En cours → Échouée « l'élément choisi n'existe plus » (AS17).
- [x] Onglet « Assistant » du ticket, avec le nombre de demandes.

## Commentaires

### 29.11.2026 — Réalisation

**Ce qui a été construit.**
- **Bouton et fenêtre** :
  - « Demander à l'assistant » se trouve dans l'en-tête d'un ticket Action non fermé. Il est absent sur une action Terminée ou Annulée, et sur les autres types de ticket.
  - La fenêtre n'a qu'un usage. Elle l'affiche déjà choisi, avec sa ligne d'aide, sans liste à cocher (« usage, s'il y en a plusieurs », ticket 08).
  - « Action à préparer (non fermée) » nomme l'action.
  - L'encadré « Ce qui sera transmis » donne la ligne de l'action, la ligne BABOK, puis la partie commune ; en « Non transmis », « Le contenu des pages ».
- **Données lues** : la partie commune et les 30 tâches du BABOK, puis une rubrique sur l'action :
  - sa description ;
  - ses parties prenantes concernées (noms) ;
  - ses liens, ceux de son onglet Liens :
    - les tickets, avec la nature vue depuis l'action (« est bloqué par DNF-QU-001 ») ;
    - les besoins, les exigences et les pages (références).
- **Instruction** « Préparer un atelier » : en français et en anglais, la référence de l'action remplaçant `{action}`.
- **Action supprimée** avant le passage En cours : la demande devient Échouée, « l'élément choisi n'existe plus ».
- **Action fermée** après la demande : la demande se poursuit (AS17), description comprise (voir la réponse 2 ci-dessous).
- **Rangement** : l'onglet « Assistant » d'une action, avec le nombre de demandes. Il est présent sur une action fermée, pour retrouver ses avis, et absent sur les autres types.
- **Base, migration 0042** (seconde barrière) :
  - une action, et une seule ;
  - un ticket Action de l'initiative, lisible par l'auteur, à un statut non fermé à la création ;
  - sa référence écrite par la base, figée ensuite.
- **Permissions** : `scripts/roles/34` couvre les deux barrières : action absente, en trop, terminée, d'un autre type ou d'une autre initiative.

**Vérifications.**
- Passent :
  - `pnpm lint` et `pnpm typecheck` ;
  - `pnpm test` : 496 tests `shared`, 2 tests web, 27 tests du traitement de fond ;
  - `scripts/tester-roles.sh`.
- Image Docker reconstruite.
- Pas d'essai avec le vrai Hermes pour ce ticket.

**Questions à la responsable fonctionnelle.**
1. **Contenu de « ses liens »** : j'ai repris l'onglet Liens de l'action. Ce sont les tickets avec la nature du lien, puis les besoins, les exigences et les pages. Cela vous convient-il ?
2. **Action fermée entre la demande et sa lecture** : la description n'est plus transmise (AS15), alors que l'instruction dit « d'après sa description » et que « Données lues » annonce encore la description. Faut-il plutôt la transmettre dans ce cas, ou garder la règle d'AS15 ?
3. **« Reposer la question » sur une action fermée depuis** : je l'ai masqué, puisque le bouton n'existe que sur une action non fermée (AS22). Est-ce bien ce que vous voulez ?
4. **Fenêtre à un seul usage** : ni la question « Que demandez-vous à l'assistant ? », ni bouton à cocher ; l'usage est affiché d'emblée. Cette présentation convient-elle ?
5. **Intitulés dans les données lues** : « Action à préparer DNF-AC-004 — Titre », « Parties prenantes concernées », « Pages liées ». Ils conviennent ?
6. **Traduction anglaise** à relire (`shared/src/i18n.ts`, bloc `en`) :
   - l'instruction ;
   - « Action to prepare (not closed) » ;
   - la ligne de l'encadré ;
   - les intitulés des données lues.

**Réponses de la responsable (29.11.2026).**
1. Liens repris de l'onglet Liens de l'action : acceptés.
2. Action fermée entre la demande et sa lecture : sa description est transmise quand même (option A). C'est une exception à AS15, ajoutée à la spécification. Fait (`readChosenAction`, `api/src/assistant/assistant-context.service.ts`). Dans la partie commune, la description d'un ticket fermé reste écartée.
3. « Reposer la question » masqué sur une action fermée depuis : accepté.
4. Fenêtre à un seul usage, sans liste à cocher : acceptée.
5. Intitulés des données lues : acceptés.
6. Traduction anglaise relue et acceptée.
