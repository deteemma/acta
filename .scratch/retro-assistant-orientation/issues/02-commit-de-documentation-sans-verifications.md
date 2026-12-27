# 02: Commit de documentation seule sans vérifications locales

**What to build:** Un commit qui ne touche que des tickets ou de la documentation s'enregistre aussitôt. Tout autre commit lance les vérifications comme avant.

**Blocked by:** —

**Status:** ready-for-human (réalisé le 27.12.2026, en attente de validation)

Origine : rétrospective du chantier de l'assistant qui oriente, 27.12.2026 (piste 3). Du 19 au 25.12.2026, 19 commits sur 43 ne contenaient que de la documentation, et chacun lançait toutes les vérifications, souvent 2 à 3 minutes.

- [x] `.husky/pre-commit` s'arrête aussitôt si tous les fichiers sont des `.md` de `.scratch/`, `docs/`, `.out-of-scope/` ou de la racine.
- [x] Un seul autre fichier lance tout : code, script de `.scratch/`, guide de l'assistant (`shared/assistant-guides/`, lu par les tests), `.env.example`.
- [x] Un fichier déplacé compte aussi à son ancien emplacement.
- [x] La CI est inchangée : elle vérifie tout à chaque envoi sur `main`.
