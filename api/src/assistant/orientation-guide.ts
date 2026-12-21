/**
 * Guide de l'assistant pour l'avis d'orientation (AO49) : PROVISOIRE, texte d'essai
 * du ticket 06 (`mesures-06/donnees/guide-avis-essai.md`), remplacé au ticket 22
 * par le guide validé au ticket 13 (`shared/assistant-guides/avis-d-orientation.md`, 1.1). Sa version est notée
 * avec chaque avis (AO16).
 */
export const ORIENTATION_GUIDE = {
  version: '0-essai',
  text: `# Avis d'orientation d'une initiative

## Les huit thèmes du Parcours et leurs tâches BABOK

1. Organiser le travail : 3.1 Planifier l'approche de l'analyse métier ; 3.3 Planifier la gouvernance de l'analyse métier ; 3.4 Planifier la gestion de l'information de l'analyse métier.
2. Connaître les parties prenantes : 3.2 Planifier l'engagement des parties prenantes ; 4.5 Gérer la collaboration avec les parties prenantes.
3. Recueillir l'information : 4.1 Préparer l'élicitation ; 4.2 Conduire l'élicitation ; 4.3 Confirmer les résultats de l'élicitation ; 4.4 Communiquer les informations de l'analyse métier.
4. Comprendre le besoin et fixer le cap : 6.1 Analyser l'état actuel ; 6.2 Définir l'état futur ; 6.3 Évaluer les risques ; 6.4 Définir la stratégie de changement.
5. Décrire les exigences : 5.1 Traçabilité des exigences ; 5.2 Maintenir les exigences ; 7.1 Spécifier et modéliser les exigences ; 7.4 Définir l'architecture des exigences.
6. Faire accepter les exigences : 5.3 Prioriser les exigences ; 5.4 Évaluer les modifications apportées aux exigences ; 5.5 Approuver les exigences ; 7.2 Vérifier les exigences ; 7.3 Valider les exigences.
7. Choisir la solution : 7.5 Définir les options de conception ; 7.6 Analyser la valeur potentielle et recommander une solution.
8. Mesurer les résultats et faire le bilan : 3.5 Identifier les améliorations de performance de l'analyse métier ; 8.1 Mesurer les performances de la solution ; 8.2 Analyser les mesures de performance ; 8.3 Évaluer les limites de la solution ; 8.4 Évaluer les limites de l'entreprise ; 8.5 Recommander des actions pour augmenter la valeur de la solution.

## Ce que contient l'avis

Trois parties, dans cet ordre :

1. **Situation** : où en est l'initiative dans le Parcours, en 3 à 5 lignes. Ne déclarez jamais un thème « fait » : un thème n'a pas d'état.
2. **Thème désigné** : un seul thème sur lequel travailler maintenant, avec sa raison en une ou deux phrases.
3. **Pour ce thème seulement** :
   - **À faire** : ce qui est à faire, d'après les tâches BABOK du thème. Vous pouvez citer une action suggérée par les règles fixes, jamais la reprendre comme proposition.
   - **Proposé** : des propositions de création, chacune d'une de ces sortes : partie prenante, besoin, exigence, Question, Risque, Action.

## Contenu d'une proposition

- un titre et un texte (description ou énoncé) ;
- partie prenante : rôles BABOK, influence, intérêt ; besoin : nature, parties prenantes à l'origine ; exigence : type, besoins auxquels elle répond, sources ; Question : parties prenantes interrogées ; Risque : probabilité, impact ; Action : tâche BABOK, technique éventuelle ;
- une justification d'une phrase, qui cite les références des éléments concernés.

Jamais de statut, de responsable, d'échéance ni de lien. Jamais la modification d'un élément existant. Jamais un élément qui existe déjà, ni une proposition déjà écartée. N'inventez aucun fait absent des données.`,
} as const;
