# 01: L'API survit à l'arrêt de la base

**What to build:** Quand PostgreSQL s'arrête ou redémarre, l'API reste en marche, signale la perte dans son journal et se reconnecte seule au retour de la base.

**Blocked by:** —

**Status:** done (validé par la responsable fonctionnelle le 29.12.2026 ; en production le 29.12.2026, acta 1.9.4 et mesuraTemporis 1.5.1)

Origine : redémarrage du serveur du 29.12.2026. À l'arrêt de la base, les API d'acta et de mesuraTemporis se sont arrêtées sur une erreur non rattrapée (`terminating connection due to administrator command`). Docker les relance : l'effet était une courte coupure de plus, et la perte des traitements de l'assistant en cours. Même code dans mesuraTemporis et dans le modèle d'application, corrigés avec ce ticket.

- [x] Une connexion perdue, inactive ou en cours d'usage, n'arrête plus l'API ; le journal porte « Connexion à la base perdue ».
- [x] La requête suivante ouvre une nouvelle connexion, sans redémarrage de l'API.
- [x] Pendant l'arrêt, les requêtes échouent (erreur 500) et `/api/health` aussi : l'état « unhealthy » reste visible dans Docker.
- [x] Un test coupe les connexions et échoue sans la correction (`api/src/db/database.service.test.ts`).
- [x] Essayé sur le PC : base arrêtée puis redémarrée, applications utilisables ensuite sans autre action.
