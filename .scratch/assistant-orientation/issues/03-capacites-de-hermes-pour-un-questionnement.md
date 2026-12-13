# Capacités de Hermes pour un questionnement par tours

Type: research
Status: open
Label: wayfinder:research

## Question

Que sait faire Hermes Agent, dans la version installée sur le serveur, pour une conversation en plusieurs tours ? Peut-il garder une session d'un tour à l'autre par son API, combien de temps, et avec quel isolement entre utilisateurs ? Peut-on à l'inverse lui renvoyer tout l'historique à chaque tour, et jusqu'à quelle taille de contexte (Ollama, `qwen3.5:9b`) ? Qu'est-ce qu'un skill Hermes, peut-il porter le déroulement d'un questionnement, et peut-il le faire sans outil, sans mémoire et sans écriture de skills, comme l'exige le premier lot (AS26, AS36, ADR-0022) ? Que coûte en temps un tour court ?

Les réponses servent au ticket 05, qui choisit entre la continuité tenue par ACTA (échanges renvoyés à chaque tour) et celle tenue par Hermes (session). Point de départ : `.scratch/assistant/issues/01-capacites-integration-hermes.md`.
