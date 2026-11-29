# 22: Transmettre l'initiative, ou seulement la page

**What to build:** Pour « Relire une page » et « Contrôler la traçabilité et la cohérence », l'auteur décide, à chaque demande, de transmettre ou non l'initiative à l'assistant. C'est tout ou rien : il ne choisit pas les éléments un à un.

**Blocked by:** 15 — Relire une page et traçabilité

**Status:** done (validé par la responsable fonctionnelle le 29.11.2026)

Règles : [spécification](../spec.md) AS41. Décisions prises avec la responsable fonctionnelle le 29.11.2026, en quatre séries de questions (synthèse ci-dessous).

## Décisions du 29.11.2026

1. **Usages concernés** : seulement « Relire une page » et « Contrôler la traçabilité et la cohérence ». Les autres usages ne changent pas, Brouillon Gherkin compris.
2. **Ce qui est facultatif** : la **partie commune** des données lues, en bloc (ticket 07, point 2) :
   - la fiche ;
   - les parties prenantes, les besoins et les exigences ;
   - les tickets ;
   - les actions suggérées ;
   - la liste des pages ;
   - les faits calculés par ACTA, date du jour comprise.
   
   Le contenu de la page choisie (ou des deux pages) est toujours transmis.
3. **Traçabilité, case décochée** : ACTA transmet quand même le texte des **seuls** besoins, exigences et tickets liés aux pages choisies, et rien d'autre de l'initiative. Ces éléments gardent les champs de la partie commune :
   - besoins : référence, titre, nature, description, sources ;
   - exigences : référence, titre, type, statut et date de ce statut, énoncé, exigence parente et besoins (par leur référence), sources ;
   - tickets : référence, type, titre, statut, échéance, responsable, Epic, tâche et technique BABOK, avec la description des seuls tickets non fermés.
   
   Aucun fait calculé n'est transmis.
4. **Case** : « Transmettre l'initiative », placée sous le choix de la page. Elle est cochée à chaque nouvelle demande, et son état n'est pas mémorisé d'une demande à l'autre. Une aide figure en dessous :
   - Relire une page : « Fiche, parties prenantes, besoins, exigences, tickets, actions suggérées, liste des pages et faits calculés. Décochée, l'assistant ne lit que la page choisie. »
   - Traçabilité : même début, puis « … Décochée, l'assistant ne lit que les pages choisies et les éléments qui leur sont liés. »
5. **Encadré « Ce qui sera transmis » et rubrique « Données lues »** : le choix est enregistré avec la demande, et l'encadré comme la rubrique le reflètent. Case cochée, ils restent comme aujourd'hui. Case décochée :
   - **Relire une page** :
     - Transmis : « Le contenu de la page PG-004, dans son dernier enregistrement » ;
     - Non transmis : « L'initiative : fiche, parties prenantes, besoins, exigences, tickets, actions suggérées, liste des pages, faits calculés », puis les lignes actuelles.
   - **Traçabilité** :
     - Transmis : la ligne actuelle sur les pages, puis « Les besoins, exigences et tickets liés à ces pages, avec la description des seuls tickets non fermés » ;
     - Non transmis : « Le reste de l'initiative : fiche, parties prenantes, autres besoins, exigences et tickets, actions suggérées, liste des pages, faits calculés », puis les lignes actuelles.
6. **Signal « L'initiative a changé depuis cet avis »** (AS19) : seul compte ce qui a été transmis. Sans l'initiative, ce sont la page choisie, ses liens et, pour la traçabilité, les éléments liés. Une modification de la fiche ou d'un autre ticket n'allume pas le signal.
7. **Plafond** (AS20) : quand l'initiative est transmise, le message de refus devient « Trop de données pour cet usage : choisissez une page plus courte ou ne transmettez pas l'initiative. ». Sans elle, le message actuel reste.
8. **Instructions générales, case décochée** : la ligne sur les faits calculés est remplacée par :
   - Relire une page : « Seule la page choisie t'est transmise, pas le reste de l'initiative : ne suppose rien de ses besoins, de ses exigences ni de ses tickets. »
   - Traçabilité : « Seules les pages choisies et les besoins, exigences et tickets qui leur sont liés te sont transmis, pas le reste de l'initiative. »
   
   Les autres lignes ne changent pas.
9. **Instruction de l'usage, case décochée** :
   - Relire une page : « Relis la page {page}. Relève les contradictions dans la page (chiffres, dates, montants, rôles ou règles qui ne concordent pas) et les points laissés en suspens… ». C'est le texte actuel, moins « et avec les besoins et les exigences de l'initiative ».
   - Traçabilité, une page : « Confronte la page {page} aux besoins et aux exigences qui lui sont liés. Liste les contradictions entre la page et un besoin ou une exigence, en citant les deux ; les éléments de la page qu'aucune exigence liée ne couvre ; les besoins, exigences et tickets liés à la page qu'elle ne mentionne pas. Pour chaque point, … ». La fin reste identique.
   - Traçabilité, deux pages : la même adaptation, puis la phrase de comparaison actuelle, inchangée.
   
   Case cochée, les instructions restent les mêmes.
10. **« Reposer en précisant » et « Reposer la question »** reprennent l'état de la case de la demande d'origine, et l'auteur peut le modifier (comme le mode de réponse, AS12).

Pas de nouvel ADR : la décision se défait facilement.

## À faire

- [x] Case « Transmettre l'initiative » et son aide dans la fenêtre, pour les deux usages.
- [x] Choix enregistré avec la demande (migration), contrôlé par la base : faux seulement pour ces deux usages.
- [x] Données lues sans partie commune ; pour la traçabilité, éléments liés avec leurs champs.
- [x] Instructions adaptées, en français et en anglais.
- [x] Encadré et rubrique « Données lues » selon le choix.
- [x] Signal de changement limité à ce qui a été transmis.
- [x] Message de refus du plafond selon le choix.
- [x] « Reposer » reprend le choix.
- [x] Tests `shared`, traitement de fond, `scripts/tester-roles.sh` ; image Docker reconstruite.

## Commentaires

### 29.11.2026 — Réalisation

**Ce qui a été construit.**
- **Fenêtre** : sous le choix de la page, la case « Transmettre l'initiative », cochée, avec son aide propre à l'usage. L'encadré « Ce qui sera transmis » suit la case en direct.
- **Base, migration 0048** (seconde barrière) :
  - colonne `initiative_sent`, vraie par défaut ;
  - fausse refusée hors de Relire une page et de la traçabilité ;
  - figée après la création, comme le mode.
- **Données lues sans l'initiative** :
  - ni faits calculés, ni fiche, ni parties prenantes, ni actions suggérées, ni liste des pages ;
  - pour la traçabilité, les rubriques « Besoins », « Exigences » et « Tickets » ne contiennent que les éléments liés aux pages choisies, avec les champs de la partie commune ;
  - le plafond porte sur ce texte réduit, à la création comme au passage En cours.
- **Instructions** : instructions générales et de l'usage adaptées (points 8 et 9), en français et en anglais.
- **Signal de changement** : sans l'initiative, ni la fiche ni les éléments non liés ne comptent ; la page choisie et ses éléments liés comptent.
- **Plafond** : message « … ou ne transmettez pas l'initiative. » quand la case est cochée, pour ces deux usages.
- **Reposer** : reprend l'état de la case, modifiable.
- **Permissions** : `scripts/roles/34`, deux contrôles (API et base).

**Vérifications.**
- Passent :
  - `pnpm lint` et `pnpm typecheck` ;
  - `pnpm test` : 541 tests `shared`, 2 tests web, 31 tests du traitement de fond ;
  - `scripts/tester-roles.sh` : tous les contrôles.
- Image Docker reconstruite, migration 0048 appliquée.
- Pas d'essai avec le vrai Hermes.

**Questions à la responsable fonctionnelle.**
1. **Intitulés des données lues sans l'initiative (traçabilité)** : les rubriques gardent les titres « Besoins », « Exigences », « Tickets ». Les instructions générales précisent au modèle qu'il ne reçoit que les éléments liés. Faut-il des titres propres (« Besoins liés aux pages choisies »…) ?
2. **Traçabilité sans l'initiative, page sans aucun lien** : les trois rubriques sont transmises vides (« — »). L'assistant ne peut alors que comparer deux pages entre elles, ou relever l'absence de liens. Cela vous convient-il ?
3. **Traduction anglaise** à relire (`shared/src/i18n.ts`, bloc `en`) : la case et ses aides, les lignes de l'encadré, le message du plafond, les instructions adaptées.

**Réponses de la responsable (29.11.2026).**
1. Oui : titres propres. Fait : « Besoins liés aux pages choisies », « Exigences liées aux pages choisies », « Tickets liés aux pages choisies » (en anglais « Needs/Requirements/Tickets linked to the chosen pages »), avec leur test.
2. Rubriques vides pour une page sans lien : acceptées.
3. Traduction anglaise relue et acceptée.
