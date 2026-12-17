# Charge du serveur : mesure sur des avis et des tours réels

Type: task
Status: claimed
Label: wayfinder:task
Blocked by: 02, 05, 10

## Question

Mesurer sur le serveur, avec le modèle local, le temps d'un avis d'orientation et d'un tour de questionnement tels que décidés aux tickets 02 et 05, puis estimer la charge de la file pour le nombre d'initiatives et de BA en production, à côté des demandes du premier lot. Les chiffres servent à décider si la fréquence des avis doit être bornée et si le renforcement du serveur doit être ouvert (zone floue de la carte).

Point de départ : `.scratch/assistant/issues/02-mesure-modele-local.md`. Ces mesures portaient sur `qwen3.5:9b` ; le serveur utilise désormais `batiai/gemma4-26b:iq4` (constat de la recherche 03) : fixer avec la responsable le ou les modèles à mesurer.

**Avis d'orientation** (ticket 02) : mode Approfondie, produit par le passage de nuit (02 h 00 par défaut), après les demandes des BA. Mesurer la durée du passage pour toutes les initiatives changées en une journée, et vérifier qu'il se termine avant le début de la journée de travail.

**Questionnement** : premières durées mesurées à l'essai du ticket 10 (Ollama direct, `batiai/gemma4-26b:iq4`, initiative fictive courte, serveur sans autre demande) : tour 1 de 70 à 85 s, tours suivants de 15 à 25 s, conclusion en Approfondie de 15 à 16 min. La durée de la conclusion est renvoyée ici (décision du 14.12.2026).

**Nombre de propositions par avis** (renvoyé par le ticket 01) : décider, selon la mesure, s'il faut un nombre maximal de propositions de l'assistant par avis.
