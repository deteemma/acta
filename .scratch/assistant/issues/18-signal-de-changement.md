# 18: Signal « L'initiative a changé depuis cet avis »

**What to build:** Un avis signale, en les nommant, les éléments transmis qui ont été modifiés, ajoutés ou supprimés depuis sa date de lecture.

**Blocked by:** 12 — Faire le point, de bout en bout

**Status:** done (validé par la responsable fonctionnelle le 29.11.2026)

Règles : [spécification](../spec.md) AS11, AS19. Détail au [ticket 07](07-donnees-par-usage.md) ; textes au [ticket 08](08-maquette-du-panneau.md).

- [x] Signal sur l'avis quand un élément transmis a été modifié, ajouté ou supprimé après la date de lecture ; le passage du temps ne compte pas (AS19).
- [x] Page dont seule la liste a été transmise : seuls comptent un changement de titre, un ajout ou une suppression (AS19).
- [x] Le signal nomme les éléments : « P-003 modifiée, EX-012 ajoutée, T-020 supprimé. » (AS19).
- [x] Jamais sur l'avis d'une question libre (AS11).
- [x] Règle de détection dans `shared/`, avec tests pour chaque usage livré.

## Commentaires

### 29.11.2026 — Décisions avant la réalisation

Quatre réponses de la responsable fonctionnelle :
1. **Éléments sans référence** : une partie prenante est nommée par son nom (« Service RH ajoutée ») ; la fiche de l'initiative, membres compris, par « fiche de l'initiative modifiée ».
2. **Actions suggérées et couverture BABOK** : elles ne déclenchent pas le signal. Elles découlent des autres éléments, déjà surveillés, et du passage du temps.
3. **Brouillon Gherkin** : un scénario est nommé lui-même (« SC-004 ajouté, SC-002 modifié ») ; un changement du Contexte donne « EX-012 modifiée ».
4. **Comparaison du contenu** : seul compte ce qui a été transmis. Un commentaire ou la description d'un ticket fermé n'allument rien. Un retour à l'identique éteint le signal.

Trois autres réponses, après la revue :
5. **Accord d'un ticket selon son type** :
   - au féminin : action, question, décision, demande de changement ;
   - au masculin : risque, Epic, ainsi que les types ajoutés dans l'administration, dont le genre n'est pas connu.
6. **Date du statut des exigences** : elle est exclue du signal. Sans historique, elle suit l'heure de la lecture ; un changement de statut se voit déjà par le statut lui-même.
7. **Scénarios réordonnés** : l'exigence apparaît « modifiée ».

### 29.11.2026 — Réalisation

**Ce qui a été construit.**
- Au passage En cours, ACTA note une empreinte de chaque élément transmis, avec la date de lecture.
- À chaque affichage de l'avis, ACTA relit l'initiative avec les droits de l'auteur et compare les empreintes.
- Le signal s'affiche sous l'en-tête de l'avis, dans un encadré d'information :
  - « L'initiative a changé depuis cet avis : DNF-PA-003 modifiée, DNF-EX-012 ajoutée, DNF-TA-020 supprimé. »
- Ce qui compte, selon l'élément :
  - la page relue : son contenu, son titre et sa page parente ;
  - les pages de la traçabilité : leur contenu, leur titre, leur page parente et leurs liens ;
  - l'action à préparer : sa description, même fermée, ses parties prenantes concernées et ses liens ;
  - les exigences du Gherkin : leur Contexte, leur langue et l'ordre de leurs scénarios ; les scénarios eux-mêmes sont nommés à part ;
  - les pages de la seule liste : leur titre.
- Ne comptent pas :
  - la date du statut des exigences (point 6) ;
  - le déplacement d'une page de la seule liste sous une autre page.

**Limites.**
- Les avis reçus avant ce ticket n'ont pas d'empreinte : ils n'auront jamais de signal.
- Renommer une partie prenante la donne « modifiée », sous son nouveau nom.
- Renommer un membre, ou changer son adresse affichée, donne « fiche de l'initiative modifiée ».
- Renommer un statut dans l'administration donne modifiés les éléments à ce statut : le libellé transmis a changé.

**Vérifications.**
- Passent :
  - `pnpm lint` et `pnpm typecheck` ;
  - `pnpm test` : 516 tests `shared`, 2 tests web, 30 tests du traitement de fond ;
  - `scripts/tester-roles.sh`, avec deux nouveaux contrôles : les empreintes en base, et le signal rendu par l'API.
- Image Docker reconstruite.

**Questions à la responsable fonctionnelle.**
1. **Les quatre limites** ci-dessus vous conviennent-elles ?
2. **Traduction anglaise** à relire (`shared/src/i18n.ts`, bloc `en`) :
   - « The initiative has changed since this advice: DNF-EX-001 modified, DNF-EX-012 added, DNF-TA-020 deleted. » ;
   - « initiative sheet ».

**Réponses de la responsable (29.11.2026).** Les deux points sont acceptés tels que réalisés :
1. Les quatre limites lui conviennent.
2. La traduction anglaise est relue et acceptée.
