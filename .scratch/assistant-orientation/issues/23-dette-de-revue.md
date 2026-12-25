# 23: Dette de revue du chantier de l'assistant qui oriente le BA

**What to build:** Les remarques de la revue d'ensemble du chantier (ticket 22) restées sans correction, pour que la responsable décide de leur sort (corriger, garder, abandonner) au lieu de les voir revenir à la revue suivante.

**Blocked by:** —

**Status:** done (validé par la responsable fonctionnelle le 25.12.2026 ; version 1.9.1 déployée le même jour)

## Règles tranchées par la responsable fonctionnelle

| Fichier | Remarque | Ticket | Décision (25.12.2026) |
|---|---|---|---|
| `web/src/questioning-session.tsx` (`StoppedTurn`), `api/src/assistant/questioning-session.service.ts` | Après l'échec ou l'annulation du dernier tour, le BA ne peut que « Renvoyer », abandonner ou effacer ; « Conclure maintenant » n'est pas proposé, et l'API le refuse. AO36 dit que le BA demande la conclusion « à tout moment » ; AO42 ne cite que « Renvoyer ». Exemple : trois tours répondus, le quatrième échoue à chaque fois ; impossible de conclure sur les réponses déjà données. | 22 | Corriger : proposer aussi « Conclure maintenant » |
| `web/src/questioning-session.tsx` (`AbandonSession`, `EraseSession`) | Des réponses saisies mais pas encore envoyées sont perdues à « Abandonner la séance » ou « Effacer la séance ». La confirmation est demandée, mais elle ne dit rien de ces réponses, et l'alerte de modification non enregistrée n'apparaît pas (`CODING_STANDARDS.md`, « Formulaire de saisie »). | 22 | Corriger : le dire dans la confirmation |

## Remarques de code

Tri confié à Claude par la responsable fonctionnelle (« trie et implémente », 25.12.2026).

| Fichier | Remarque | Ticket | Décision (25.12.2026) |
|---|---|---|---|
| `scripts/rejeu-guides/seance.mjs` | Récrit à la main les instructions, la forme d'un tour et l'historique que `@app/shared` construit depuis le ticket 18 (`questioningTurnRequest`, `questioningConclusionRequest`) : un prochain rejeu jugerait un message qu'ACTA n'envoie pas. **À faire avant la prochaine revue des guides (AO52).** | 22 | Corriger |
| `scripts/rejeu-guides/seance.mjs`, `construire-avis.mjs` | Taille de contexte 131 072 recopiée, alors que l'ADR-0036 la veut lue dans le modèle. | 22 | Corriger |
| `scripts/rejeu-guides/*.mjs` | Identifiants en français (`chargerBabok`, `lireInitiative`, `reponsesDe`…), contre la règle « identifiants en anglais ». | 22 | Corriger |
| `api/migrations/0058_…`, `api/src/assistant/orientation-queue.service.ts` | « Passage de nuit » s'appelle `nightly_run` au glossaire, mais `orientation_night`, `startNight` et `lastNight` dans le code. Le plus simple : corriger le glossaire. | 22 | Corriger le glossaire |
| `api/src/assistant/orientation-worker.service.ts`, `questioning-worker.service.ts` | `start`, `produce` et `describe` ont la même forme dans les deux traitements. | 22 | Garder en dette (à reprendre si un troisième traitement s'ajoute) |
| `api/src/assistant/proposal-choice.ts` | `adviceSource` et `sessionSource` ne diffèrent guère que par la table et la clé. | 22 | Abandonner ([`.out-of-scope`](../../../.out-of-scope/remarques-de-revue-de-l-assistant-orientation.md)) |
| `scripts/roles/42` à `48` | `inTransaction` (transaction annulée, avec points de reprise) recopié dans chaque section, comme dans 34 et 35 ; sa place serait dans `commun.mjs`. | 22 | Corriger |
| `shared/src/assistant-proposals.ts`, `web/src/proposal-card.tsx` | L'aiguillage sur la sorte de proposition revient en sept endroits ; une table par sorte les réunirait. Proche de la remarque gardée en dette pour les thèmes (ticket 17 des thèmes). | 22 | Garder en dette (à reprendre si une sorte de proposition s'ajoute) |
| `shared/src/i18n.ts`, `questioning-session.ts`, `assistant-guide.ts` | « Tour {n} sur 5 » recopie `MAX_QUESTIONING_TURNS` ; les bornes 1 à 8 des thèmes sont récrites malgré `isThemeNumber`. | 22 | Corriger |
| `shared/src/assistant-context.ts`, `orientation-advice.ts`, `questioning-session.ts` | Le séparateur « : » selon la langue est récrit trois fois. | 22 | Corriger |
| `web/src/styles.css`, `orientation-advice.tsx`, `proposal-card.tsx` | La classe `questioning-actions` range aussi les boutons de l'avis et des propositions : nom trompeur. `margin-top: 0.2em` écrit en dur sur l'icône d'une question (ADR-0018). | 22 | Corriger |
| `api/src/assistant/questioning-session.service.ts` (`resend`) | « Renvoyer » ne dit pas quel tour il vise : avec deux onglets, l'un resté sur un tour échoué, l'autre ayant demandé une conclusion elle aussi échouée, « Renvoyer » dans le premier redemande la conclusion. Rare, sans perte de données. | 23 | Garder en dette |
| `scripts/rejeu-guides/appeler.mjs` | La lecture de `num_ctx` recopie celle d'`OllamaClient.contextLength`. | 23 | Garder en dette |
| `web/src/questioning-session.tsx` | Les réponses saisies sont suivies à deux endroits (`typedTurn` et `useUnsavedForm`). | 23 | Garder en dette |
| `scripts/roles/commun.mjs` | `inDbTransaction` pourrait s'appuyer sur `inRolledBackTransaction`. | 23 | Garder en dette |

Les quatre dernières lignes viennent de la revue de ce ticket ; décision de la responsable fonctionnelle. Les remarques gardées en dette restent dans ce ticket : une revue qui les retrouve ne les rapporte pas de nouveau.

## Compte rendu (25.12.2026)

**Règles** (reportées dans la spécification : AO36, AO41, AO42, AO45, AO59)
- Après un tour échoué ou annulé, « Conclure maintenant » est à côté de « Renvoyer ». La conclusion prend la place du tour non abouti et porte sur les réponses déjà données. Une conclusion échouée ne propose que « Renvoyer ».
- Avec des réponses saisies et non envoyées, « Abandonner la séance » et « Effacer la séance » ajoutent à leur confirmation : « Vos réponses non envoyées seront perdues. » / « Your unsent answers will be lost. »

**Rejeu des guides** : les messages d'une séance viennent des fonctions d'ACTA, et la taille de contexte est lue dans le modèle au moment de l'appel. Comparé à la version précédente : requêtes d'avis identiques, hors taille de contexte. Pas encore rejoué sur le serveur : l'appel à Ollama sera éprouvé à la prochaine revue des guides.

**Confirmé par la responsable fonctionnelle le 25.12.2026** (reporté dans la spécification : AO42)
- « Conclure maintenant » est proposé même si c'est le tout premier tour qui échoue, donc sans aucune réponse du BA (« à tout moment », AO36).
