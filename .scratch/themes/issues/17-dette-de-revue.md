# 17: Dette de revue du chantier des thèmes

**Blocked by:** —

**Status:** needs-triage

Remarques de revue laissées sans correction, une ligne par remarque.

| Fichier | Remarque | Ticket |
|---|---|---|
| `CONTEXT.md` | « Bulle d'aide » et « Ce qui est attendu de vous » n'ont pas d'entrée au glossaire : leurs noms de code (`helpTips`, `expectedOfYou`) ne sont fixés nulle part. À reprendre avec le glossaire du ticket 16. | 10 |
| `api/migrations/0057_reglages_de_la_personne.sql` | En base, la politique de lecture de `app_user` laisse un membre d'une même initiative lire la ligne d'un autre, donc aussi ses deux réglages. L'API ne montre que les siens. Question pour la responsable : ces réglages sont-ils privés même en lecture ? | 10 |
| `shared/src/schemas.ts`, `api/src/users/users.service.ts` | Les deux réglages voyagent toujours ensemble (DTO, `select`, `set`) : un sous-objet les regrouperait. Laissé tel quel, deux booléens ne le justifient pas encore. | 10 |
