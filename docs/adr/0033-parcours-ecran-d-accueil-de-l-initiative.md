# ADR-0033 — Le Parcours, écran d'accueil de l'initiative sur le web

- **Statut** : accepté (validé par la responsable fonctionnelle le 11.12.2026)
- **Date** : 2026-12-11
- **Remplace** : le point 3 de l'[ADR-0021](0021-navigation-par-arborescence.md) (branches de l'arborescence) ; ses autres points restent en vigueur.

## Contexte

L'ADR-0021 a donné au web une arborescence de l'initiative, dont la première
branche est le **Tableau de bord** (couverture des tâches BABOK, actions
suggérées). Un utilisateur a pourtant du mal à comprendre comment fonctionne
ACTA : le BA qui connaît mal le BABOK ne sait pas par où commencer, le BA
expérimenté est gêné par le nombre d'écrans.

Le cadrage « thèmes » (`.scratch/themes/`, 10 et 11.12.2026) regroupe le
travail en huit **thèmes**, ordonnés en un **Parcours**. Une maquette jetable
(branche `prototype/themes`) a comparé trois places pour les thèmes :

- **A** — à la place de l'arborescence : il aurait fallu remplacer tout
  l'ADR-0021, montrer les tickets fermés dans la colonne et n'atteindre les
  listes complètes que depuis un thème ;
- **B** — le Parcours en écran d'accueil, l'arborescence à côté ;
- **C** — un bandeau de thèmes qui filtre l'arborescence.

La responsable fonctionnelle a retenu **B** le 10.12.2026 (ticket 04 de la
carte). Garder à la fois un Parcours d'accueil et un nœud Tableau de bord
aurait fait deux écrans d'ensemble concurrents.

## Décision

1. Sur le web, l'écran d'accueil d'une initiative est le **Parcours** : choisir
   une initiative dans le sélecteur l'ouvre. Une entrée « Parcours » se trouve
   au-dessus de l'arborescence, hors de celle-ci.
2. Le Parcours a trois onglets : « Thèmes » (le premier), « Tâches BABOK »,
   « Actions suggérées ». Les deux derniers reprennent, sans changement, le
   contenu des onglets du Tableau de bord, avec le bouton « Demander à
   l'assistant » et le dernier avis de l'assistant.
3. **Remplace le point 3 de l'ADR-0021** : la racine de l'arborescence est
   l'initiative ; ses branches sont : Parties prenantes, Besoins, Exigences,
   Tickets, Pages, Équipe. Le Tableau de bord n'en fait plus partie.
4. Les anciennes adresses du Tableau de bord mènent à l'onglet correspondant du
   Parcours.
5. Le Parcours, ses onglets et chaque thème ont leur adresse (ADR-0021,
   point 8).
6. Cette décision ne concerne que le web : le mobile garde sa navigation.

## Conséquences

- L'utilisateur arrive sur ce qui est attendu de lui plutôt que sur la fiche de
  l'initiative ; la fiche reste ouverte par la racine de l'arborescence.
- Le Tableau de bord n'est plus un nœud mais deux onglets : le glossaire
  (`CONTEXT.md`) et les textes qui le nomment sont à mettre à jour.
- Un même objet peut s'atteindre par deux chemins (un thème, une branche) ; il
  garde le fil d'Ariane de l'arborescence.
- Web et mobile s'éloignent encore : le mobile n'a ni Parcours ni Tableau de
  bord.
- Le calcul du contenu des thèmes (pages, actions, objets) s'ajoute au
  chargement de l'initiative : sa performance sur une initiative très fournie
  est à surveiller, comme celle de l'arborescence.

> Rappel : un ADR accepté n'est jamais modifié de sa propre initiative. Pour le
> faire évoluer, on propose un nouvel ADR et on attend une validation explicite.
