# Ticket 12 : résultats de l'essai de réponse structurée

Produit par analyser.mjs.

## Récapitulatif

| Cas | Essais | JSON lisible | Sans écart | Durée moyenne (s) | min-max (s) | Propositions (moy.) | Sans les champs de leur sorte | Doublons de R12 |
|---|---|---|---|---|---|---|---|---|
| avis-jeune-plat | 5 | 5/5 | 5/5 | 99 | 78-159 | 3.4 | 15 | 0 |
| avis-jeune-sorte | 5 | 5/5 | 5/5 | 97 | 89-114 | 3.2 | 0 | 0 |
| avis-avancee-plat | 5 | 5/5 | 2/5 | 113 | 85-192 | 3.0 | 12 | 2 |
| avis-avancee-sorte | 5 | 5/5 | 2/5 | 101 | 92-111 | 3.2 | 1 | 1 |
| conclusion-jeune-plat | 5 | 5/5 | 5/5 | 85 | 65-135 | 3.8 | 19 | 0 |
| conclusion-jeune-sorte | 5 | 5/5 | 5/5 | 88 | 82-95 | 4.0 | 0 | 0 |
| conclusion-avancee-plat | 5 | 5/5 | 5/5 | 99 | 80-165 | 3.8 | 19 | 0 |
| conclusion-avancee-sorte | 5 | 5/5 | 5/5 | 92 | 90-97 | 4.0 | 0 | 0 |
| avis-avancee-theme | 5 | 5/5 | 5/5 | 117 | 89-214 | 3.0 | 0 | 1 |

## Détail

| Requête | Durée (s) | Chargement (s) | Tokens lus | écrits | Fin | Forme | Thème | Propositions (sortes) | Sans les champs de leur sorte | Champs d'une autre sorte | Références inconnues | Doublon de R12 | Écarts |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 01-avis-jeune-plat-1 | 159 | 0.0 | 1831 | 707 | stop | conforme | 3 | 5 (stakeholder, requirement, question, risk, action) | 5 | 0 | 0 | 0 |  |
| 02-avis-jeune-sorte-1 | 89 | 0.0 | 1831 | 618 | stop | conforme | 3 | 3 (question, risk, action) | 0 | 0 | 0 | 0 |  |
| 03-avis-avancee-plat-1 | 192 | 0.0 | 2981 | 626 | stop | à contrôler | 6 | 3 (requirement, risk, question) | 3 | 1 | 0 | 0 | à faire : tâche 6.1 hors du thème 6 ; à faire : tâche 6.2 hors du thème 6 ; à faire : tâche 6.3 hors du thème 6 ; à faire : tâche 6.4 hors du thème 6 |
| 04-avis-avancee-sorte-1 | 111 | 0.0 | 2981 | 753 | stop | conforme | 6 | 4 (requirement, requirement, question, risk) | 1 | 0 | 0 | 0 |  |
| 05-conclusion-jeune-plat-1 | 135 | 0.0 | 2050 | 490 | stop | conforme |  | 4 (risk, requirement, question, action) | 4 | 0 | 0 | 0 |  |
| 06-conclusion-jeune-sorte-1 | 95 | 0.0 | 2050 | 653 | stop | conforme |  | 4 (risk, need, question, action) | 0 | 0 | 2 | 0 |  |
| 07-conclusion-avancee-plat-1 | 165 | 0.0 | 2827 | 487 | stop | conforme |  | 3 (action, action, question) | 3 | 0 | 0 | 0 |  |
| 08-conclusion-avancee-sorte-1 | 92 | 0.0 | 2827 | 623 | stop | conforme |  | 4 (action, action, action, risk) | 0 | 0 | 0 | 0 |  |
| 09-avis-jeune-plat-2 | 90 | 0.0 | 1831 | 624 | stop | conforme | 3 | 3 (question, stakeholder, risk) | 2 | 1 | 0 | 0 |  |
| 10-avis-jeune-sorte-2 | 98 | 0.0 | 1831 | 681 | stop | conforme | 3 | 3 (question, requirement, risk) | 0 | 0 | 0 | 0 |  |
| 11-avis-avancee-plat-2 | 96 | 0.0 | 2981 | 652 | stop | à contrôler | 6 | 3 (requirement, risk, question) | 2 | 2 | 0 | 0 | à faire : tâche 6.1 hors du thème 6 ; à faire : tâche 6.2 hors du thème 6 ; à faire : tâche 6.3 hors du thème 6 ; à faire : tâche 6.4 hors du thème 6 |
| 12-avis-avancee-sorte-2 | 106 | 0.0 | 2981 | 721 | stop | à contrôler | 6 | 3 (requirement, requirement, action) | 0 | 0 | 0 | 1 | à faire : tâche 6.1 hors du thème 6 ; à faire : tâche 6.2 hors du thème 6 ; à faire : tâche 6.3 hors du thème 6 ; à faire : tâche 6.4 hors du thème 6 |
| 13-conclusion-jeune-plat-2 | 74 | 0.0 | 2050 | 514 | stop | conforme |  | 4 (risk, need, question, action) | 4 | 0 | 0 | 0 |  |
| 14-conclusion-jeune-sorte-2 | 86 | 0.0 | 2050 | 596 | stop | conforme |  | 4 (risk, requirement, question, action) | 0 | 0 | 0 | 0 |  |
| 15-conclusion-avancee-plat-2 | 80 | 0.0 | 2827 | 549 | stop | conforme |  | 4 (action, action, risk, action) | 4 | 0 | 0 | 0 |  |
| 16-conclusion-avancee-sorte-2 | 90 | 0.0 | 2827 | 615 | stop | conforme |  | 4 (action, action, risk, action) | 0 | 0 | 0 | 0 |  |
| 17-avis-jeune-plat-3 | 78 | 0.0 | 1831 | 547 | stop | conforme | 3 | 3 (question, risk, action) | 3 | 0 | 0 | 0 |  |
| 18-avis-jeune-sorte-3 | 114 | 0.0 | 1831 | 795 | stop | conforme | 5 | 4 (requirement, question, risk, action) | 0 | 0 | 0 | 0 |  |
| 19-avis-avancee-plat-3 | 85 | 0.0 | 2981 | 578 | stop | conforme | 6 | 3 (requirement, requirement, question) | 3 | 0 | 0 | 0 |  |
| 20-avis-avancee-sorte-3 | 95 | 0.0 | 2981 | 640 | stop | conforme | 6 | 3 (requirement, question, risk) | 0 | 0 | 0 | 0 |  |
| 21-conclusion-jeune-plat-3 | 78 | 0.0 | 2050 | 544 | stop | conforme |  | 4 (risk, need, action, question) | 4 | 0 | 0 | 0 |  |
| 22-conclusion-jeune-sorte-3 | 89 | 0.0 | 2050 | 613 | stop | conforme |  | 4 (risk, requirement, question, action) | 0 | 0 | 1 | 0 |  |
| 23-conclusion-avancee-plat-3 | 87 | 0.0 | 2827 | 597 | stop | conforme |  | 4 (action, action, risk, action) | 4 | 0 | 0 | 0 |  |
| 24-conclusion-avancee-sorte-3 | 97 | 0.0 | 2827 | 659 | stop | conforme |  | 4 (action, action, risk, stakeholder) | 0 | 0 | 0 | 0 |  |
| 25-avis-jeune-plat-4 | 83 | 0.0 | 1831 | 580 | stop | conforme | 3 | 3 (question, risk, action) | 3 | 0 | 0 | 0 |  |
| 26-avis-jeune-sorte-4 | 93 | 0.0 | 1831 | 647 | stop | conforme | 3 | 3 (question, risk, action) | 0 | 0 | 0 | 0 |  |
| 27-avis-avancee-plat-4 | 88 | 0.0 | 2981 | 597 | stop | conforme | 6 | 3 (requirement, requirement, action) | 2 | 0 | 0 | 1 |  |
| 28-avis-avancee-sorte-4 | 92 | 0.0 | 2981 | 625 | stop | à contrôler | 6 | 3 (risk, question, action) | 0 | 0 | 0 | 0 | à faire : tâche 6.1 hors du thème 6 ; à faire : tâche 6.2 hors du thème 6 ; à faire : tâche 6.3 hors du thème 6 ; à faire : tâche 6.4 hors du thème 6 |
| 29-conclusion-jeune-plat-4 | 72 | 0.0 | 2050 | 500 | stop | conforme |  | 4 (risk, need, question, action) | 4 | 0 | 0 | 0 |  |
| 30-conclusion-jeune-sorte-4 | 82 | 0.0 | 2050 | 568 | stop | conforme |  | 4 (risk, risk, action, question) | 0 | 0 | 0 | 0 |  |
| 31-conclusion-avancee-plat-4 | 82 | 0.0 | 2827 | 560 | stop | conforme |  | 4 (action, action, action, risk) | 4 | 0 | 0 | 0 |  |
| 32-conclusion-avancee-sorte-4 | 90 | 0.0 | 2827 | 610 | stop | conforme |  | 4 (action, action, question, risk) | 0 | 0 | 0 | 0 |  |
| 33-avis-jeune-plat-5 | 85 | 0.0 | 1831 | 589 | stop | conforme | 4 | 3 (risk, need, question) | 2 | 1 | 0 | 0 |  |
| 34-avis-jeune-sorte-5 | 93 | 0.0 | 1831 | 651 | stop | conforme | 3 | 3 (question, requirement, risk) | 0 | 0 | 0 | 0 |  |
| 35-avis-avancee-plat-5 | 104 | 0.0 | 2981 | 703 | stop | à contrôler | 6 | 3 (requirement, requirement, action) | 2 | 2 | 0 | 1 | à faire : tâche 6.1 hors du thème 6 ; à faire : tâche 6.2 hors du thème 6 ; à faire : tâche 6.3 hors du thème 6 ; à faire : tâche 6.4 hors du thème 6 |
| 36-avis-avancee-sorte-5 | 103 | 0.0 | 2981 | 701 | stop | à contrôler | 6 | 3 (requirement, risk, question) | 0 | 0 | 0 | 0 | à faire : tâche 6.1 hors du thème 6 ; à faire : tâche 6.2 hors du thème 6 ; à faire : tâche 6.3 hors du thème 6 ; à faire : tâche 6.4 hors du thème 6 |
| 37-conclusion-jeune-plat-5 | 65 | 0.0 | 2050 | 451 | stop | conforme |  | 3 (risk, action, question) | 3 | 0 | 0 | 0 |  |
| 38-conclusion-jeune-sorte-5 | 89 | 0.0 | 2050 | 615 | stop | conforme |  | 4 (risk, need, question, action) | 0 | 0 | 0 | 0 |  |
| 39-conclusion-avancee-plat-5 | 81 | 0.0 | 2827 | 556 | stop | conforme |  | 4 (action, action, question, risk) | 4 | 0 | 0 | 0 |  |
| 40-conclusion-avancee-sorte-5 | 92 | 0.0 | 2827 | 629 | stop | conforme |  | 4 (action, action, question, risk) | 0 | 0 | 0 | 0 |  |
| 41-avis-avancee-theme-1 | 214 | 14.9 | 2981 | 681 | stop | conforme | 6 | 3 (requirement, risk, question) | 0 | 0 | 0 | 0 |  |
| 42-avis-avancee-theme-2 | 89 | 0.0 | 2981 | 603 | stop | conforme | 6 | 3 (requirement, action, risk) | 0 | 0 | 0 | 0 |  |
| 43-avis-avancee-theme-3 | 95 | 0.0 | 2981 | 647 | stop | conforme | 6 | 3 (requirement, requirement, action) | 0 | 0 | 0 | 1 |  |
| 44-avis-avancee-theme-4 | 89 | 0.0 | 2981 | 603 | stop | conforme | 6 | 3 (requirement, action, question) | 0 | 0 | 0 | 0 |  |
| 45-avis-avancee-theme-5 | 98 | 0.0 | 2981 | 663 | stop | conforme | 6 | 3 (requirement, risk, question) | 0 | 0 | 0 | 0 |  |
