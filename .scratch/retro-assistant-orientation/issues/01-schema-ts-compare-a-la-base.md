# 01: `schema.ts` comparé à la base réelle

**What to build:** Une colonne ou une table ajoutée par une migration et oubliée dans `api/src/db/schema.ts` fait échouer les tests de permissions, avec son nom.

**Blocked by:** —

**Status:** ready-for-human (réalisé le 27.12.2026, en attente de validation)

Origine : rétrospective du chantier de l'assistant qui oriente, 27.12.2026 (piste 2). Au ticket 21 de ce chantier, la migration 0067 ajoutait une colonne `theme` à deux tables ; seule la revue a vu qu'elle manquait dans `schema.ts`, car elle ne servait que dans du SQL écrit à la main, que `tsc` ne vérifie pas.

- [x] Section 49 de `scripts/roles/`, lancée avec les autres par `scripts/tester-roles.sh` : noms des tables et des colonnes comparés dans les deux sens.
- [x] Le contrôle échoue quand une colonne `theme` est retirée du fichier.
- [x] Les tables que l'API ne lit jamais elle-même sont listées avec leur raison (registre des migrations, numéros de référence, dernier état d'un ticket).

Limite : les types ne sont pas comparés, seulement les noms.
