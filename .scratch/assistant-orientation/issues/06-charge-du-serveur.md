# Charge du serveur : mesure sur des avis et des tours réels

Type: task
Status: resolved
Label: wayfinder:task
Blocked by: 02, 05, 10

## Question

Mesurer sur le serveur, avec le modèle local, le temps d'un avis d'orientation et d'un tour de questionnement tels que décidés aux tickets 02 et 05, puis estimer la charge de la file pour le nombre d'initiatives et de BA en production, à côté des demandes du premier lot. Les chiffres servent à décider si la fréquence des avis doit être bornée et si le renforcement du serveur doit être ouvert (zone floue de la carte).

Point de départ : `.scratch/assistant/issues/02-mesure-modele-local.md`. Ces mesures portaient sur `qwen3.5:9b` ; le serveur utilise désormais `batiai/gemma4-26b:iq4` (constat de la recherche 03) : fixer avec la responsable le ou les modèles à mesurer.

**Avis d'orientation** (ticket 02) : mode Approfondie, produit par le passage de nuit (02 h 00 par défaut), après les demandes des BA. Mesurer la durée du passage pour toutes les initiatives changées en une journée, et vérifier qu'il se termine avant le début de la journée de travail.

**Questionnement** : premières durées mesurées à l'essai du ticket 10 (Ollama direct, `batiai/gemma4-26b:iq4`, initiative fictive courte, serveur sans autre demande) : tour 1 de 70 à 85 s, tours suivants de 15 à 25 s, conclusion en Approfondie de 15 à 16 min. La durée de la conclusion est renvoyée ici (décision du 14.12.2026).

**Nombre de propositions par avis** (renvoyé par le ticket 01) : décider, selon la mesure, s'il faut un nombre maximal de propositions de l'assistant par avis.

## Réponse

Mesure du 17.12.2026 sur le serveur de production (Xeon D-2141I, 16 fils, sans carte graphique), de 19 h 38 à 21 h 45, une demande à la fois, Ollama 0.40.21 appelé directement, contexte de 65 536 tokens. Initiatives **fictives** seulement. Scripts, données, réponses et résultats bruts : [`mesures-06/`](../mesures-06/). Fichiers de mesure effacés du serveur.

**Cadre fixé avec la responsable** : le modèle en service seulement (`batiai/gemma4-26b:iq4`) ; volume visé de **10 initiatives et 5 BA** ; passage de nuit terminé à **07 h 00**, soit 5 heures. En production ce jour-là : 3 comptes, 1 initiative active, 8 demandes à l'assistant depuis le 01.12.2026, toutes en Rapide (en moyenne de 60 à 150 s selon l'usage, pour celles qui ont abouti).

**Durées**

| Cas | Mode | Tokens lus | Tokens écrits | Durée |
|---|---|---|---|---|
| Jeune, tour 1 | Rapide | 1 289 | 127 | 71 s, dont 15 s de chargement du modèle |
| Jeune, tour 2 | Rapide | 1 510 | 104 | 23 s |
| Jeune, tour 3, après une demande sur une autre initiative | Rapide | 1 717 | 88 | 21 s |
| Avancée, tour 1 | Rapide | 2 434 | 143 | 99 s |
| Grande, tour 1 | Rapide | 14 060 | 135 | **12 min 38 s** |
| Jeune, conclusion | Rapide | 1 978 | 354 | **1 min 01 s** (15 min 23 s en Approfondie le 14.12.2026, même séance) |
| Avancée, avis | Rapide | 2 787 | 510 | **2 min 45 s** |
| Jeune, avis | Approfondie | 1 636 | 3 972 | 10 min 39 s |
| Avancée, avis | Approfondie | 2 785 | 8 444 | 24 min 08 s |
| Avancée, avis, 3 propositions au plus | Approfondie | 2 792 | 4 202 | 10 min 42 s (environ 12 min sans le cache) |
| Avancée, avis, seconde passe | Approfondie | 2 785 | 7 415 | 19 min 37 s (environ 21 min sans le cache) |
| Grande, avis | Approfondie | 14 411 | 8 656 | **41 min 52 s** |

**Constats**

1. **Vitesse** : environ 30 tokens lus par seconde (19 sur la grande initiative), de 5 à 7 écrits. La réflexion fait la durée d'un avis en Approfondie ; la lecture fait celle du premier tour d'une séance.
2. **Passage de nuit, 10 initiatives** : en Approfondie, 1 h 47 (jeunes), de 2 h à 4 h (avancées), **7 h (grandes), au-delà de 07 h 00**. En Rapide : 28 min (avancées) et environ 2 h 20 (grandes, estimation : aucun avis Rapide n'a été mesuré sur la grande initiative).
3. **Journée, 5 BA** (hypothèse : une séance de 5 tours et deux demandes chacun, initiative avancée, en Rapide) : environ 40 min de traitement en tout. La file n'est pas un obstacle.
4. **Deux BA en même temps** : une demande intercalée n'a pas fait perdre le cache de la séance (un seul essai, une seule demande intercalée).
5. **Qualité** : la réflexion n'a pas donné de meilleurs avis (jugement de Claude, une passe Rapide contre trois Approfondie sur l'initiative avancée). « À faire » se réduit souvent à la liste des tâches du thème ; confusion entre 7.2 et 7.3 dans deux avis en Approfondie ; thème discutable pour l'initiative jeune.
6. **Règle non suivie** : les quatre avis de l'initiative avancée reprennent l'action suggérée R12 comme proposition, dans les deux modes, malgré la consigne (contraire au ticket 02, point 10).
7. **Retards non vus** : aucun avis ne signale l'atelier dont l'échéance est dépassée (DNF-AC-004), comme au premier lot.
8. **Contexte du modèle** : avant la mesure, le modèle était chargé avec un contexte de 131 072 tokens. Un appel qui en demande un autre (65 536) le fait recharger : environ 15 s à chaque bascule.

**Décisions de la responsable (17.12.2026)**

- **(a) Avis d'orientation en mode Rapide.** Remplace le point 5 du ticket 02.
- **(b) Conclusion de séance en mode Rapide.** Remplace, pour la conclusion, le point 7 du ticket 05.
- **(c) Données d'une séance** : ACTA envoie en détail les seuls éléments du thème de la séance, et le reste de l'initiative en résumé chiffré, pour raccourcir le premier tour d'une grande initiative. L'avis d'orientation n'est pas concerné.
- **(d) Aucun nombre maximal de propositions par avis** : aucun avis mesuré n'en a fait plus de 3.
- **(e) Renforcement du serveur non ouvert**, et fréquence inchangée : un avis par nuit et par initiative au plus.

**Renvoyé** à [Rédiger la spécification et les ADR](08-rediger-la-specification.md) :

- comment empêcher la reprise d'une action suggérée comme proposition (constat 6), puisque la consigne ne suffit pas ;
- fournir à l'assistant les retards calculés par ACTA (constat 7) ;
- utiliser le même contexte de modèle pour les appels directs à Ollama et pour Hermes (constat 8) ;
- ce qui se passe si le thème de la séance est lui-même volumineux : premier tour encore au-delà de 3 minutes (seuil du ticket 10), à partir d'environ 4 500 tokens lus en tout (estimation).
