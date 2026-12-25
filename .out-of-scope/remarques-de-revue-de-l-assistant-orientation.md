# Remarque de revue écartée du chantier de l'assistant qui oriente le BA

La revue d'ensemble du chantier a proposé un remaniement interne, sans effet pour l'utilisateur. Il n'est pas retenu (tri du 25.12.2026, confié à Claude par la responsable fonctionnelle).

| Remarque | Pourquoi elle est écartée |
|---|---|
| Réunir `adviceSource` et `sessionSource` (`api/src/assistant/proposal-choice.ts`), qui ne diffèrent guère que par la table et la clé. | Un nom de table donné en paramètre ferait perdre à Kysely la vérification des colonnes ; deux courtes définitions typées sont plus sûres. |

Si ce point gêne un jour un changement réel, la question pourra se reposer.

Les revues de code ne rapportent plus cette remarque.

## Demandes précédentes

- [Ticket 23 « Dette de revue du chantier de l'assistant qui oriente le BA »](../.scratch/assistant-orientation/issues/23-dette-de-revue.md), remarque apparue à la revue du ticket 22.
