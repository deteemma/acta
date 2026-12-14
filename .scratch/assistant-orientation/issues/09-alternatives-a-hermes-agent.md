# Alternatives à Hermes Agent pour le questionnement par tours

Type: research
Status: claimed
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
