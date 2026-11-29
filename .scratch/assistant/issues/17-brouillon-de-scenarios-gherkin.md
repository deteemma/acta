# 17: Brouillon de scénarios Gherkin

**What to build:** Depuis une exigence de solution fonctionnelle, le BA demande un brouillon de scénarios Gherkin pour 1 à 3 exigences de même langue. L'avis se range dans l'onglet « Assistant » de l'exigence.

**Blocked by:** 12 — Faire le point, de bout en bout

**Status:** ready-for-human (réalisé, à valider par la responsable fonctionnelle)

Règles : [spécification](../spec.md) AS10, AS14, AS17, AS22, AS29, AS29b, AS30. Détail aux tickets [06](06-choix-premier-lot.md) et [07](07-donnees-par-usage.md) ; textes au [ticket 08](08-maquette-du-panneau.md).

- [x] Bouton « Demander à l'assistant » dans l'en-tête d'une exigence de solution fonctionnelle ; fenêtre qui permet d'ajouter jusqu'à 2 autres exigences de solution fonctionnelle (AS10, AS22).
- [x] Exigences d'une autre langue de fonctionnalité que la première choisie : grisées, avec une ligne qui l'explique (AS29b).
- [x] Données : partie commune, exigences choisies avec leurs scénarios et leur contexte existants (ticket 07).
- [x] Instruction « Brouillon Gherkin » en français et en anglais, avec la langue de la fonctionnalité et ses mots-clés (AS29).
- [x] Mise en garde du brouillon Gherkin ajoutée par ACTA (AS30).
- [x] Exigence supprimée → Échouée « l'élément choisi n'existe plus » ; exigence qui n'est plus de solution fonctionnelle → Échouée « l'élément choisi ne convient plus à cet usage » (AS17).
- [x] Onglet « Assistant » de l'exigence, avec le nombre de demandes. Pour un brouillon sur plusieurs exigences, l'avis se range seulement sur l'exigence d'où la demande est partie (décision de la responsable du 26.11.2026).

## Commentaires

### 29.11.2026 — Décisions avant la réalisation

1. Une exigence dont la langue n'est pas encore fixée (ni scénario ni Contexte) compte pour la langue d'ACTA de l'auteur au moment de la demande, pour le brouillon comme pour la règle « même langue ».
2. Ligne sous les exigences grisées : « Le brouillon n'a qu'une langue : seules les exigences en français, comme DNF-EX-004, peuvent s'ajouter. »

Les deux sont ajoutées à AS29b dans la spécification.

### 29.11.2026 — Réalisation

**Ce qui a été construit.**
- **Bouton et fenêtre** :
  - « Demander à l'assistant » se trouve dans l'en-tête d'une exigence de solution fonctionnelle, et seulement là.
  - La fenêtre n'a qu'un usage, déjà choisi, comme au ticket 16.
  - Sous « De 1 à 3 exigences de solution fonctionnelles », l'exigence d'origine est nommée. Deux listes « Ajouter (facultatif)… » proposent les autres exigences de solution fonctionnelles de l'initiative.
  - Les exigences d'une autre langue sont grisées, avec la ligne décidée ci-dessus.
  - Une exigence déjà choisie dans l'une des listes est grisée dans l'autre.
  - L'encadré donne « Pour DNF-EX-004 et DNF-EX-005 : les scénarios et le contexte existants, la langue de la fonctionnalité », puis la partie commune.
- **Données lues** : la partie commune, puis une rubrique par exigence choisie, dans l'ordre de la demande. Chacune donne :
  - la langue de la fonctionnalité ;
  - le Contexte ;
  - les scénarios existants, avec leur référence, leur titre et leur texte.

  L'énoncé de l'exigence est déjà dans la partie commune. Il n'y a pas de BABOK (AS14).
- **Instruction** « Brouillon Gherkin » en français et en anglais. ACTA y remplace :
  - les exigences : « DNF-EX-004, DNF-EX-005 et DNF-EX-006 » ;
  - la langue : « en anglais » ;
  - les mots-clés de cette langue, ceux d'AS29.
- **Mise en garde** du ticket 08, ajoutée par ACTA en tête de l'avis (AS30).
- **Échecs** au passage En cours :
  - exigence supprimée : « l'élément choisi n'existe plus » ;
  - exigence qui n'est plus de solution fonctionnelle : « l'élément choisi ne convient plus à cet usage ».
- **Rangement** : un onglet « Assistant » sur l'exigence d'origine seulement, avec le nombre de demandes. L'avis s'y range.
- **Base, migration 0043** (seconde barrière) :
  - de 1 à 3 exigences distinctes, de solution fonctionnelles, de l'initiative, de même langue ;
  - leurs références écrites par la base.
- **Permissions** : `scripts/roles/34` couvre les deux barrières. Une demande est refusée quand une exigence :
  - est absente ou en trop ;
  - est en double ;
  - n'est pas fonctionnelle ;
  - vient d'une autre initiative ;
  - est d'une autre langue.

  Une exigence sans langue suit celle de l'auteur.

**Vérifications.**
- Passent :
  - `pnpm lint` et `pnpm typecheck` ;
  - `pnpm test` : 503 tests `shared`, 2 tests web, 30 tests du traitement de fond ;
  - `scripts/tester-roles.sh`.
- Image Docker reconstruite.
- Pas d'essai avec le vrai Hermes pour ce ticket.

**Questions à la responsable fonctionnelle.**
1. **Langue gardée après suppression** : une exigence dont on a supprimé tous les scénarios et le Contexte garde la langue fixée par le premier d'entre eux (D5 : la fonctionnalité « reste ensuite »). Elle ne prend donc pas la langue de l'auteur. Cela vous convient-il ?
2. **Langue changée entre la demande et sa lecture** : le brouillon prend la langue de la première exigence telle qu'elle est lue au passage En cours. La demande se poursuit même si les exigences n'ont plus la même langue (AS17 : « tout autre changement laisse la demande se poursuivre »). Est-ce bien ce que vous voulez ?
3. **Onglet « Assistant » sur une exigence qui n'est plus de solution fonctionnelle** : il reste affiché tant qu'elle a des demandes, pour retrouver leurs avis, mais sans « Reposer la question ». C'est le même choix que pour une action fermée (ticket 16). D'accord ?
4. **« Reposer la question »** reprend les autres exigences choisies si elles existent encore et sont toujours de solution fonctionnelles. D'accord ?
5. **Intitulés des données lues** : « Exigence pour le brouillon Gherkin DNF-EX-004 — Titre », « Langue de la fonctionnalité », « Contexte », « Scénarios existants ». Ils conviennent ?
6. **Traduction anglaise** à relire (`shared/src/i18n.ts`, bloc `en`) :
   - l'instruction ;
   - la mise en garde ;
   - la ligne grisée ;
   - l'encadré ;
   - les intitulés des données lues.

**Réponses de la responsable (29.11.2026).** Les six points sont acceptés tels que réalisés :
1. Une exigence garde la langue fixée par D5, même après suppression de ses scénarios et de son Contexte.
2. Le brouillon prend la langue de la première exigence lue au passage En cours ; la demande se poursuit.
3. L'onglet « Assistant » reste sur une exigence qui a changé de type, sans « Reposer la question ».
4. « Reposer la question » reprend les autres exigences encore valables.
5. Les intitulés des données lues sont acceptés.
6. La traduction anglaise est relue et acceptée.
