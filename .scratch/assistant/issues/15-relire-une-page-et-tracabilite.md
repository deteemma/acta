# 15: Relire une page et traçabilité

**What to build:** Depuis une page, le BA demande une relecture de cohérence ou un contrôle de traçabilité sur une ou deux pages. L'avis se range dans l'onglet « Assistant » de la page.

**Blocked by:** 12 — Faire le point, de bout en bout

**Status:** ready-for-human (réponses de la responsable du 29.11.2026 appliquées ; validation sur acta.localhost attendue)

Règles : [spécification](../spec.md) AS10, AS14, AS17, AS21, AS22, AS29, AS30, « Points de vigilance » (contenu des pages). Détail aux tickets [06](06-choix-premier-lot.md) et [07](07-donnees-par-usage.md) ; textes au [ticket 08](08-maquette-du-panneau.md).

- [x] Bouton « Demander à l'assistant » dans l'en-tête d'une page ; fenêtre avec les usages « Relire une page » et « Contrôler la traçabilité et la cohérence » ; seconde page facultative pour la traçabilité (AS10, AS22).
- [x] Contenu de la page (document éditeur, ADR 0019) transmis en texte lisible (titres, listes, tableaux), jamais en JSON brut ; c'est ce texte qui est compté (AS21).
- [x] Instructions « Relire une page », « Traçabilité, une page » et « Traçabilité, deux pages », en français et en anglais (AS29).
- [x] Mise en garde de la relecture de cohérence ajoutée par ACTA (AS30).
- [x] Page supprimée avant le passage En cours → Échouée « l'élément choisi n'existe plus » (AS17).
- [x] Onglet « Assistant » de la page, avec le nombre de demandes. Pour une traçabilité sur deux pages, l'avis se range seulement sur la page d'où la demande est partie (décision de la responsable du 26.11.2026).
- [x] Refus à la création si la page est trop longue, avec le message d'AS20.

## Commentaires

### 29.11.2026 — Réalisation

**Ce qui a été construit.**
- **Fenêtre depuis une page** :
  - « Relire une page » et « Contrôler la traçabilité et la cohérence », avec leur ligne d'aide ;
  - la page est déjà choisie (« Page à relire », « Une ou deux pages ») ;
  - pour la traçabilité, une liste « Ajouter (facultatif)… » propose les autres pages de l'initiative ;
  - « Réponse approfondie » porte « · conseillée pour cet usage » pour la traçabilité ;
  - l'encadré « Ce qui sera transmis » nomme les pages choisies.
  La fenêtre de l'initiative garde ses trois usages sans élément.
- **Données lues** : partie commune, puis chaque page choisie, titre et contenu de son dernier enregistrement. Pour la traçabilité, s'y ajoutent ses besoins, exigences et tickets liés. Le contenu est mis en texte lisible :
  - les titres de la page descendent de deux niveaux, sous ceux de l'initiative ;
  - listes à puces et numérotées, sous-listes en retrait ;
  - tableaux en Markdown ;
  - ni mise en forme, ni adresse des liens, ni images (AS15).
  C'est ce texte qui est compté pour le plafond, à la création comme au passage En cours.
- **Instructions** : les trois, en français et en anglais ; les références des pages remplacent `{page}`.
- **Avis** : la mise en garde de la relecture de cohérence apparaît avant le texte de l'avis, comme dans la maquette. La carte rappelle les pages choisies.
- **Rangement** : onglet « Assistant » de la page, avec le nombre de demandes. Une demande se range sur la page d'où elle est partie, même avec une seconde page. L'onglet « Assistant » de l'initiative ne montre plus que les demandes sans élément.
- **Base, migration 0041** (seconde barrière) :
  - nombre de pages selon l'usage : une pour la relecture, une ou deux pour la traçabilité ;
  - pages distinctes, de la même initiative, lisibles par l'auteur ;
  - références des pages écrites par la base à la création, puis figées : l'avis nomme encore une page supprimée après coup.
  Préparer un atelier et le Gherkin, pas encore proposés, n'acceptent aucun élément ; les tickets 16 et 17 ajouteront leur nombre.
- **Permissions** : `scripts/roles/34` couvre les pages choisies sur les deux barrières.

**Vérifications.**
- Passent :
  - `pnpm lint` et `pnpm typecheck` ;
  - `pnpm test` : 490 tests `shared`, 2 tests web, 25 tests du traitement de fond ;
  - `scripts/tester-roles.sh`.
- Image Docker reconstruite.
- Pas d'essai avec le vrai Hermes pour ce ticket.

**Questions à la responsable fonctionnelle.**
1. **Instruction « Traçabilité, deux pages »** (`assistantInstructions.check_traceability_two`). AS29 dit « la même instruction pour {page 1} et {page 2} ». Je l'ai mise au pluriel : « Confronte les pages P-003 et P-005… ; les éléments des pages qu'aucune exigence ne couvre ; les besoins, exigences et tickets liés à une page qu'elle ne mentionne pas… », suivie de « Compare aussi les deux pages entre elles… ». Ce texte vous convient-il ?
2. **Page d'origine supprimée** : ses demandes ne se voient plus nulle part. Elles ne sont ni sur la page, disparue, ni sur l'initiative, qui ne range que les demandes sans élément. Le fil de l'initiative (ticket 19) les montrera. D'ici là, est-ce acceptable ?
3. **Page supprimée pendant que la fenêtre est ouverte** : l'envoi est refusé avec le message d'erreur général, faute de texte prévu. Faut-il un message propre ?
4. **Intitulés dans les données lues** : « Page P-003 — Titre (dernier enregistrement) », « Besoins liés », « Exigences liées », « Tickets liés », « Page sans contenu ». Ils conviennent ?
5. **Tableaux** : la première ligne d'un tableau est toujours transmise comme ligne d'en-tête, même si la page n'en a pas. Est-ce acceptable ?
6. **Traduction anglaise** à relire (`shared/src/i18n.ts`, bloc `en`) :
   - les trois instructions ;
   - la mise en garde de la relecture ;
   - « Page to review », « One or two pages », « Add (optional)… », « · recommended for this use » ;
   - les lignes de l'encadré ;
   - les intitulés des données lues.

**Réponses de la responsable (29.11.2026).**
1. Instruction « Traçabilité, deux pages » au pluriel : acceptée.
2. Demandes d'une page d'origine supprimée invisibles jusqu'au fil (ticket 19) : acceptable.
3. Pas de message propre pour une page supprimée pendant que la fenêtre est ouverte : le message général suffit.
4. Intitulés des données lues : acceptés.
5. Non : la première ligne n'est transmise comme en-tête que si le tableau de la page a une ligne d'en-tête. Fait (`pageReadableText`, `shared/src/assistant-context.ts`, avec son test).
6. Traduction anglaise relue et acceptée.
