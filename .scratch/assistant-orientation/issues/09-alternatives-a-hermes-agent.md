# Alternatives à Hermes Agent pour le questionnement par tours

Type: research
Status: resolved
Label: wayfinder:research
Blocked by: 05

## Question

Existe-t-il un autre outil qu'Hermes Agent qui réponde mieux au besoin du questionnement par tours, tel que décidé au ticket [Questionnement par tours : déroulement](05-questionnement-par-tours-deroulement.md) ? Pistes à examiner, sans s'y limiter : Letta (ex-MemGPT), Mem0, Zep / Graphiti, LangGraph, et l'appel direct d'Ollama par ACTA, sans agent.

Critères (décisions du 13.12.2026) :

1. tout tourne sur le serveur d'ACTA, avec Ollama, sans service extérieur ;
2. continuité de la séance (tours successifs), et mémoire entre les séances **cloisonnée par BA et par initiative**, jamais commune à toute l'instance ;
3. mémoire qui survit à un redémarrage, ou au moins se reconstitue depuis ce qu'ACTA garde ;
4. skills (consignes de questionnement) écrits par l'équipe, que l'outil peut **améliorer**, avec une validation humaine avant application ;
5. effacement complet sur demande d'ACTA (séance effacée, membre parti, initiative supprimée) ;
6. coût en temps sur un petit serveur sans carte graphique, une seule file pour tous (`batiai/gemma4-26b:iq4`) ; fiabilité des appels d'outils avec un petit modèle ;
7. maturité, licence, maintenance, effort d'intégration dans ACTA (Node/TypeScript, Docker Compose).

Point de départ et terme de comparaison : la recherche [Capacités de Hermes pour un questionnement par tours](03-capacites-de-hermes-pour-un-questionnement.md) et ses constats sur la branche `research/hermes-questionnement-par-tours`.

## Réponse

Recherche du 14.12.2026 sur les dépôts et la documentation officiels (Hermes v1.0.3, Ollama v0.40.22, autres outils à leur version publiée au 14.12.2026), sans rien essayer. Constats détaillés et sources : `.scratch/assistant-orientation/research/09-alternatives-a-hermes.md`, sur la branche jetable `research/alternatives-a-hermes` (50e7eec, jamais fusionnée). Ce sont des constats, pas une décision.

1. **Écartés par les critères** : Zep (nuage seulement, critère 1) ; Letta (serveur archivé en août 2026 ; son successeur Letta Code vise la programmation, nuage par défaut, mode local avec Ollama expérimental).
2. **Mem0 et Graphiti** ne gardent que la mémoire, sans séance ni skills : ils ne remplacent pas Hermes. Mem0 garde l'ancien texte dans son historique après suppression et envoie des statistiques par défaut ; Graphiti se dit fragile avec les petits modèles.
3. **Hermes** est le seul à mettre en attente de validation les améliorations de skills (`skills.write_approval`). Mais sa mémoire est commune à l'instance, rien ne survit à un redémarrage (ADR-0023), et le cloisonnement par BA et par initiative ne tient qu'aux identifiants de session envoyés par ACTA. Pour la cible A + C du ticket 05, il n'apporte que la session et la mise en attente des skills : ACTA tient déjà le reste.
4. **Candidats TypeScript, dans le conteneur `api`** : LangGraph.js (séance gardée dans PostgreSQL, effacement par `deleteThread`), Deep Agents (skills et approbation humaine des écritures), Mastra (mémoire rattachée à un `resourceId`). Ils remplissent les critères 2, 3 et 5 par la base d'ACTA ; ACTA leur fournirait la file et la validation des skills.
5. **Appel direct d'Ollama par ACTA** : remplit tous les critères et donne le tour le plus court (ni prompt d'agent ni appel d'outil) ; il faut écrire dans ACTA la gestion des appels longs, du délai maximal et de l'annulation, que fait aujourd'hui `/v1/runs`. C'est le repli prévu au ticket 05.
6. **Pour l'essai** : Hermes reste le moins coûteux à essayer (déjà installé, configuration seulement) ; l'appel direct d'Ollama ou LangGraph.js servirait de **témoin**, pour mesurer ce que Hermes apporte vraiment en qualité et en durée.
7. **Restent ouverts** : durée réelle d'un tour et fiabilité des appels d'outils avec `batiai/gemma4-26b:iq4` (tickets 06 et 10).
