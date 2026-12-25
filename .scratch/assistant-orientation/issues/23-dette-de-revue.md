# 23: Dette de revue du chantier de l'assistant qui oriente le BA

**What to build:** Les remarques de la revue d'ensemble du chantier (ticket 22) restées sans correction, pour que la responsable décide de leur sort (corriger, garder, abandonner) au lieu de les voir revenir à la revue suivante.

**Blocked by:** —

**Status:** needs-triage

## À trancher par la responsable fonctionnelle (règles)

| Fichier | Remarque | Ticket |
|---|---|---|
| `web/src/questioning-session.tsx` (`StoppedTurn`), `api/src/assistant/questioning-session.service.ts` | Après l'échec ou l'annulation du dernier tour, le BA ne peut que « Renvoyer », abandonner ou effacer ; « Conclure maintenant » n'est pas proposé, et l'API le refuse. AO36 dit que le BA demande la conclusion « à tout moment » ; AO42 ne cite que « Renvoyer ». Exemple : trois tours répondus, le quatrième échoue à chaque fois ; impossible de conclure sur les réponses déjà données. | 22 |
| `web/src/questioning-session.tsx` (`AbandonSession`, `EraseSession`) | Des réponses saisies mais pas encore envoyées sont perdues à « Abandonner la séance » ou « Effacer la séance ». La confirmation est demandée, mais elle ne dit rien de ces réponses, et l'alerte de modification non enregistrée n'apparaît pas (`CODING_STANDARDS.md`, « Formulaire de saisie »). | 22 |

## Remarques de code

| Fichier | Remarque | Ticket |
|---|---|---|
| `scripts/rejeu-guides/seance.mjs` | Récrit à la main les instructions, la forme d'un tour et l'historique que `@app/shared` construit depuis le ticket 18 (`questioningTurnRequest`, `questioningConclusionRequest`) : un prochain rejeu jugerait un message qu'ACTA n'envoie pas. **À faire avant la prochaine revue des guides (AO52).** | 22 |
| `scripts/rejeu-guides/seance.mjs`, `construire-avis.mjs` | Taille de contexte 131 072 recopiée, alors que l'ADR-0036 la veut lue dans le modèle. | 22 |
| `scripts/rejeu-guides/*.mjs` | Identifiants en français (`chargerBabok`, `lireInitiative`, `reponsesDe`…), contre la règle « identifiants en anglais ». | 22 |
| `api/migrations/0058_…`, `api/src/assistant/orientation-queue.service.ts` | « Passage de nuit » s'appelle `nightly_run` au glossaire, mais `orientation_night`, `startNight` et `lastNight` dans le code. Le plus simple : corriger le glossaire. | 22 |
| `api/src/assistant/orientation-worker.service.ts`, `questioning-worker.service.ts` | `start`, `produce` et `describe` ont la même forme dans les deux traitements. | 22 |
| `api/src/assistant/proposal-choice.ts` | `adviceSource` et `sessionSource` ne diffèrent guère que par la table et la clé. | 22 |
| `scripts/roles/42` à `48` | `inTransaction` (transaction annulée, avec points de reprise) recopié dans chaque section, comme dans 34 et 35 ; sa place serait dans `commun.mjs`. | 22 |
| `shared/src/assistant-proposals.ts`, `web/src/proposal-card.tsx` | L'aiguillage sur la sorte de proposition revient en sept endroits ; une table par sorte les réunirait. Proche de la remarque gardée en dette pour les thèmes (ticket 17 des thèmes). | 22 |
| `shared/src/i18n.ts`, `questioning-session.ts`, `assistant-guide.ts` | « Tour {n} sur 5 » recopie `MAX_QUESTIONING_TURNS` ; les bornes 1 à 8 des thèmes sont récrites malgré `isThemeNumber`. | 22 |
| `shared/src/assistant-context.ts`, `orientation-advice.ts`, `questioning-session.ts` | Le séparateur « : » selon la langue est récrit trois fois. | 22 |
| `web/src/styles.css`, `orientation-advice.tsx`, `proposal-card.tsx` | La classe `questioning-actions` range aussi les boutons de l'avis et des propositions : nom trompeur. `margin-top: 0.2em` écrit en dur sur l'icône d'une question (ADR-0018). | 22 |
