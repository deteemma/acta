# Capacités de Hermes pour un questionnement par tours

Type: research
Status: resolved
Label: wayfinder:research

## Question

Que sait faire Hermes Agent, dans la version installée sur le serveur, pour une conversation en plusieurs tours ? Peut-il garder une session d'un tour à l'autre par son API, combien de temps, et avec quel isolement entre utilisateurs ? Peut-on à l'inverse lui renvoyer tout l'historique à chaque tour, et jusqu'à quelle taille de contexte (Ollama, `qwen3.5:9b`) ? Qu'est-ce qu'un skill Hermes, peut-il porter le déroulement d'un questionnement, et peut-il le faire sans outil, sans mémoire et sans écriture de skills, comme l'exige le premier lot (AS26, AS36, ADR-0022) ? Que coûte en temps un tour court ?

Les réponses servent au ticket 05, qui choisit entre la continuité tenue par ACTA (échanges renvoyés à chaque tour) et celle tenue par Hermes (session). Point de départ : `.scratch/assistant/issues/01-capacites-integration-hermes.md`.

## Réponse

Recherche du 13.12.2026 sur le code et la documentation de Hermes v1.0.0 (version installée), le code d'Ollama et les fiches du modèle, sans rien lancer sur le serveur. Constats détaillés et sources : `.scratch/assistant-orientation/research/03-capacites-de-hermes.md`, sur la branche jetable `research/hermes-questionnement-par-tours` (jamais fusionnée).

1. **Session tenue par Hermes** : un appel avec un `session_id` existant reprend la conversation, même avec la mémoire coupée. La session vit jusqu'à sa suppression ou au redémarrage de Hermes (mémoire vive, ADR-0023). Hermes ne connaît pas les utilisateurs : seul ACTA assure l'isolement. Garder la session entre deux tours contredit l'ADR-0022, point 8 (suppression dès l'avis récupéré).
2. **Historique renvoyé par ACTA à chaque tour** : faisable (`conversation_history`, prioritaire sur la session) ; la session se supprime toujours à chaque tour. Environ 65 000 tokens utilisables ; au-delà d'environ 49 000, Hermes résume la conversation ; au-delà de la fenêtre, Ollama supprime en silence les messages les plus anciens.
3. **Skill Hermes** : un simple texte Markdown, sans état entre deux tours. Sans les outils `skills_list` et `skill_view`, exclus par AS26 et AS36, Hermes ne peut pas s'en servir. Le même texte peut être envoyé par ACTA dans les instructions de chaque tour.
4. **Temps d'un tour court** (estimé avec `qwen3.5:9b`) : environ 1 min 30 au premier tour, 3 min vers le cinquième, peut-être moins grâce au cache ; plus l'attente derrière les autres demandes.

**Fait nouveau** : le serveur n'utilise plus `qwen3.5:9b` mais `batiai/gemma4-26b:iq4` (une seule mesure : 41 s pour une réponse courte). Les chiffres du premier lot ne valent donc plus tels quels ; le modèle à mesurer est à fixer avec la responsable (ticket 06).
