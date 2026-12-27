# 04: Tests de droits complets et glossaire tenu à jour

**What to build:** L'agent qui écrit une section de `scripts/roles/` connaît la règle de couverture avant la revue, et la revue vérifie les définitions du glossaire que le changement rend fausses.

**Blocked by:** —

**Status:** ready-for-human (réalisé le 27.12.2026, en attente de validation)

Origine : rétrospective du chantier de l'assistant qui oriente, 27.12.2026 (piste 5).
- Tests incomplets aux tickets 19 et 20 : initiative archivée, auteur devenu lecteur. La règle existe (`CODING_STANDARDS.md`, « Permissions »), mais n'est lue qu'à la revue.
- Glossaire périmé aux tickets 19 et 21 : « Proposition retenue » disait encore « lue par tous les membres », ce qui était faux dans une séance.

- [x] `CLAUDE.md` : une ligne qui renvoie à « Permissions » de `CODING_STANDARDS.md` avant d'écrire ou de compléter une section de `scripts/roles/`, sans recopier la règle.
- [x] `CODING_STANDARDS.md`, « Permissions » : le cas de l'auteur qui a perdu son rôle (devenu lecteur, retiré de l'initiative) est nommé.
- [x] `CODING_STANDARDS.md`, « Langues » : pour chaque comportement changé, la revue cherche dans `CONTEXT.md` les définitions qu'il rend fausses, y compris celles des termes voisins.
