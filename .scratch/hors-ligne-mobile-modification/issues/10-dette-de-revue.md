# 10: Dette de revue

**What to build:** Les remarques des revues des tickets 03 à 09 restées sans correction, pour que la responsable décide de leur sort (corriger, garder, abandonner) au lieu de les voir revenir à la revue suivante. Aucune ne change ce que voit l'utilisateur.

**Blocked by:** aucun

**Status:** needs-triage

## Remarques

| Fichier | Remarque | Tickets |
|---|---|---|
| `api/src/actions/actions.service.ts`, `shared/src/pending-sends.ts`, `mobile/src/QuickActionSheet.tsx` | « À faire », statut de départ par défaut, est désigné par sa position `ACTION_STATUSES[0]` au lieu d'un nom partagé dans `shared/` (par exemple `DEFAULT_ACTION_STATUS`) : la règle HL51 reste implicite. | 04, 05 |
| `mobile/App.tsx`, `mobile/src/RefusalsDialog.tsx`, `mobile/src/SyncSheet.tsx`, `mobile/src/ui.tsx`, `shared/src/pending-sends.ts` | Le test sur la sorte d'envoi (`kind === 'creation'` ou `'update'`) se répète à une quinzaine d'endroits ; une table par sorte dans `shared/` (rappel, raison du refus, appel d'envoi) les réunirait. | 03, 07 |
| `mobile/src/ActionSheet.tsx`, `mobile/src/QuickActionSheet.tsx`, `mobile/src/InitiativeForm.tsx` | Les erreurs de saisie sont des objets improvisés (`{ invalid: true }`, `{ alreadySent: true }`) relus par des transtypages ; un type union explicite serait plus sûr. | 06, 08 |
| `mobile/src/QuickActionSheet.tsx` | Le test `correcting ? … : …` revient une dizaine de fois depuis que le formulaire sert à créer et à corriger ; une petite table par mode (titre, libellé, envoi) le réduirait. | 08 |

## Commentaires

### 08.12.2026 — Création

- Ticket créé par la rétrospective du second lot du mobile, avec les remarques des revues encore présentes dans le code ce jour.
