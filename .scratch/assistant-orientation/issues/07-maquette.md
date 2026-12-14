# Maquette de l'avis d'orientation et du questionnement

Type: prototype
Status: resolved
Label: wayfinder:prototype
Blocked by: 01, 04, 05, 09

## Question

Où et comment s'affichent l'avis d'orientation, le questionnement par tours et les propositions de contenu ? L'avis d'orientation forme-t-il un nouvel onglet du Parcours, s'ajoute-t-il à « Actions suggérées » sous la forme d'un tableau de ce qui est à faire (piste de la responsable du 13.12.2026), ou autre chose ? Comment le BA retient-il, modifie-t-il ou écarte-t-il une proposition ? Quels sont les textes, en français et en anglais ?

Repères : ADR-0033 (Parcours en accueil, onglets du tableau de bord), maquette du panneau de l'assistant (`.scratch/assistant/issues/08-maquette-du-panneau.md`), maquette des thèmes (branche `prototype/themes`).

## Réponse

Décidé avec la responsable fonctionnelle le 14.12.2026, sur la maquette jetable de la branche `prototype/assistant-orientation` (commit 2ee2810, jamais fusionnée). Elle comptait trois variantes : A (onglet « Orientation », séance en écran à part), B (bandeau dans « Thèmes », avis en tête du thème désigné, séance en panneau latéral), C (avis dans « Actions suggérées », séance sous le thème). Retenu : **l'avis de la variante C avec la séance en panneau de la variante B**.

**Avis d'orientation**

1. **Place** : dans l'onglet « Actions suggérées » du Parcours, qui **garde son nom** (« Actions suggérées » / « Suggested actions »).
2. **Disposition** : en tête, « Avis d'orientation de l'assistant » avec la date de lecture (« Lu cette nuit à 02 h 14 ») et, si besoin, la mention du ticket 04, point 6 ; puis, côte à côte, « Où en est l'initiative » et « Le thème sur lequel travailler » (numéro, nom, raison, boutons « Ouvrir ce thème » et « Être questionné sur ce thème ») ; puis le tableau : à gauche « Ce qui est à faire » (tâches BABOK du thème désigné, avec le renvoi éventuel à une action suggérée), suivi de la liste des **actions suggérées (règles fixes)** R1 à R15 ; à droite « Ce que l'assistant propose ». En pied, une phrase rappelle la nature de l'avis : produit automatiquement, visible de tous les membres, il ne modifie rien.
3. **Dernier avis du Parcours (TH17)** : **supprimé** de cet onglet. Les demandes restent dans l'onglet « Assistant » de l'initiative et dans le fil de l'assistant.
4. **Écran du thème désigné** : un rappel discret en tête, « Désigné par l'assistant » suivi de la raison ; l'avis complet reste dans « Actions suggérées ».

**Propositions** (ticket 01)

5. **Carte d'une proposition** : sorte, titre, texte, champs propres à la sorte, « Pourquoi : » et la justification, puis « Retenir » et « Écarter » (absents pour un lecteur).
6. **Retenir** ouvre le formulaire de création habituel, prérempli et modifiable, avec la phrase « Formulaire de création habituel, prérempli par l'assistant. Rien n'est créé tant que vous n'enregistrez pas. » et la mention « proposé par l'assistant ». Enregistrée, la carte porte « Retenue » et la référence de l'élément créé.
7. **Écarter** : la carte, grisée, porte « Écartée par vous, aujourd'hui » et le lien « Revenir sur ce choix ».
8. **Proposition liée** : tant que la proposition citée n'est pas retenue, la carte l'indique (« Cite une autre proposition de cet avis : retenez-la d'abord pour que le lien soit prérempli. »).

**Séance de questionnement** (ticket 05)

9. **Lancement** : bouton « Être questionné sur ce thème » dans l'en-tête de l'écran de chaque thème (pas « Hors des thèmes ») et dans l'avis ; « Reprendre la séance » si une séance est ouverte ; absent pour un lecteur.
10. **Panneau latéral** par-dessus l'écran du thème, fermable sans perdre la séance : « Séance privée : vous seul la voyez. », les tours passés (questions et réponses, « Sans réponse »), le tour en cours (« Tour n sur 5 au plus », une zone de réponse facultative par question, « Envoyer mes réponses », « Conclure maintenant », « Abandonner la séance »), l'attente (« En attente dans la file de l'assistant… (vous pouvez quitter l'écran) »).
11. **Conclusion**, dans le même panneau : « Synthèse », « Ce que l'assistant propose » (cartes du point 5), « Notes de séance » avec leur explication et « Effacer », puis « Effacer la séance ».

**Textes** : français et anglais, tels que dans `web/src/prototype-orientation/data.ts` (`TXT`) de la branche de la maquette, à reprendre dans la spécification.
