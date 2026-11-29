# 14: Prochaines étapes et question libre

**What to build:** Les deux autres usages sans élément s'ajoutent à la fenêtre de l'initiative : « Prochaines étapes », et la question libre qui ne lit pas l'initiative. La vue d'ensemble de l'initiative montre le dernier avis à côté des actions suggérées.

**Blocked by:** 12 — Faire le point, de bout en bout

**Status:** ready-for-human (réalisé, en attente de validation par la responsable fonctionnelle)

Règles : [spécification](../spec.md) AS10, AS11, AS14, AS22, AS28, AS29. Détail aux tickets [06](06-choix-premier-lot.md) et [07](07-donnees-par-usage.md) ; textes au [ticket 08](08-maquette-du-panneau.md).

- [x] « Prochaines étapes » : partie commune et référentiel BABOK, instruction de l'usage en français et en anglais, mode conseillé rapide (AS10, AS14, AS29).
- [x] Question libre : texte de 2 000 caractères au plus ; instructions générales propres, texte entre `<question>` et `</question>` ; aucune donnée de l'initiative transmise (AS11, AS28, AS29).
- [x] Avis de la question libre : « Réponse établie sans lire votre initiative », sans date de lecture ni rubrique « Données lues » (AS11).
- [x] Encadré « Ce qui sera transmis » propre à chaque usage (ticket 07).
- [x] Le dernier avis à côté des actions suggérées, sur le tableau de bord (AS22 ; emplacement décidé le 27.11.2026, voir les commentaires).

## Commentaires

### 27.11.2026 — Décisions de la responsable pendant la réalisation

1. **Dernier avis** : la vue d'ensemble de l'initiative ne montre pas les actions suggérées, qui sont sur le tableau de bord. Le dernier avis s'affiche donc sur l'onglet « Actions suggérées » du tableau de bord, à côté d'elles. Rien n'est ajouté à la vue d'ensemble.
2. **Question libre En cours** : un texte propre, « L'assistant prépare sa réponse (20 minutes au plus). Vous pouvez quitter cet écran : l'avis vous attendra. » Les autres usages gardent « L'assistant lit votre initiative… ».

### 27.11.2026 — Réalisation

**Ce qui a été construit.**
- **Fenêtre de la demande** : « Que demandez-vous à l'assistant ? », avec les trois usages sans élément (Prochaines étapes, Faire le point, Question libre) et leur ligne d'aide. Aucun usage n'est choisi d'avance, comme dans la maquette. « Envoyer la demande » reste grisé tant que la demande ne respecte pas les règles.
- **Question libre** :
  - l'avertissement du ticket 08, une zone de saisie (« Votre question… ») et le compteur « 1 234 / 2 000 caractères », rouge au-delà de 1 900 ;
  - pas d'encadré « Ce qui sera transmis » : l'avertissement en tient lieu.
- **Règles** (`shared/`) :
  - la question est obligatoire pour la question libre et interdite pour les autres usages ;
  - elle compte 2 000 caractères au plus, un emoji comptant pour un caractère, comme en base ;
  - le référentiel BABOK est joint à Prochaines étapes et à Faire le point, et le sera à Préparer un atelier ;
  - le dernier avis est celui qui est arrivé le plus récemment.
- **Base, migration 0040** : seconde barrière. Seule une question libre porte un texte, et elle en porte toujours un.
- **Message à Hermes** :
  - Prochaines étapes : instructions générales, données, puis l'instruction de l'usage ;
  - question libre : ses propres instructions générales, puis `<question>…</question>` et la consigne de mise en forme. Aucune donnée n'est lue ni transmise, mais les droits de l'auteur sont revérifiés au passage En cours (AS8).
- **Carte de l'avis** :
  - la question libre s'affiche en citation ;
  - l'en-tête porte « Réponse établie sans lire votre initiative », sans rubrique « Données lues ».
- **« Reposer la question »** : reprend l'usage, le mode et le texte de la question, tous modifiables.
- **Tableau de bord, onglet « Actions suggérées »** :
  - « Dernier avis de l'assistant » (titre de la maquette), avec l'usage ; question libre exclue (réponse 2 ci-dessous) ;
  - sur un écran large, deux colonnes côte à côte ; sur un écran étroit, l'un sous l'autre ;
  - rien quand il n'y a pas encore d'avis.
- **Permissions** : `scripts/roles/34` couvre la question sur les deux barrières (API et base).

**Vérifications.**
- Passent :
  - `pnpm lint` et `pnpm typecheck` ;
  - `pnpm test` : 480 tests `shared`, 2 tests web, 23 tests du traitement de fond ;
  - `scripts/tester-roles.sh`.
- Image Docker reconstruite.
- Pas d'essai avec le vrai Hermes pour ce ticket.

**À savoir.**
- Une question libre garde techniquement une date de passage En cours, qui sert au délai maximal. Elle n'est jamais affichée.
- Le texte de la question est transmis tel quel (AS18). Un BA qui écrit lui-même `</question>` dans sa question ne fait que se tromper lui-même : aucune donnée de l'initiative n'est en jeu.

**Questions à la responsable fonctionnelle.**
1. **Traduction anglaise** à relire (`shared/src/i18n.ts`, bloc `en`) :
   - l'instruction « Prochaines étapes » ;
   - les instructions générales de la question libre ;
   - l'avertissement, la zone de saisie, le compteur, « Answer given without reading your initiative » ;
   - le texte En cours de la question libre ;
   - « Latest assistant advice ».
2. **Dernier avis et question libre** : le dernier avis peut être une réponse à une question libre, donc établie sans lire l'initiative. Il s'affiche alors à côté des actions suggérées, avec la mention « Réponse établie sans lire votre initiative ». Faut-il plutôt ne montrer que les avis qui ont lu l'initiative (Prochaines étapes, Faire le point) ?

**Réponses de la responsable (29.11.2026).**
1. Traduction anglaise relue et acceptée.
2. Le dernier avis ne montre que les avis qui ont lu l'initiative : la question libre en est exclue. Fait (`latestAdvice`, `shared/src/assistant-requests.ts`, avec son test).
