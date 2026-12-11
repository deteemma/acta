# 17: Dette de revue du chantier des thèmes

**Blocked by:** —

**Status:** needs-triage

Remarques de revue laissées sans correction, une ligne par remarque.

| Fichier | Remarque | Ticket |
|---|---|---|
| `CONTEXT.md` | « Bulle d'aide » et « Ce qui est attendu de vous » n'ont pas d'entrée au glossaire : leurs noms de code (`helpTips`, `expectedOfYou`) ne sont fixés nulle part. À reprendre avec le glossaire du ticket 16. | 10 |
| `api/migrations/0057_reglages_de_la_personne.sql` | En base, la politique de lecture de `app_user` laisse un membre d'une même initiative lire la ligne d'un autre, donc aussi ses deux réglages. L'API ne montre que les siens. Tranché le 11.12.2026 par la responsable : lecture admise, il suffit que chacun ne modifie que les siens ; rien à faire. | 10 |
| `shared/src/schemas.ts`, `api/src/users/users.service.ts` | Les deux réglages voyagent toujours ensemble (DTO, `select`, `set`) : un sous-objet les regrouperait. Laissé tel quel, deux booléens ne le justifient pas encore. | 10 |
| `web/src/journey-screen.tsx` | La page provisoire d'un thème écrit son fil d'Ariane à la main (`code · nom`, puis « Parcours ») au lieu de passer par `DataScreen`, qui forme déjà le libellé de la racine : deux endroits à retoucher si ce format change. À reprendre avec l'écran d'un thème du ticket 11. | 09 |
