# 13: Liste au passage sur l'onglet « Thèmes »

**What to build:** Sur l'onglet « Thèmes » du Parcours, en passant sur un thème à la souris, ou en lui donnant le focus au clavier, on voit à côté de la liste ce qui est attendu et ses éléments par sorte, chacun cliquable, avec « Ouvrir ce thème ». Sur un écran tactile ou étroit, un chevron déplie la même liste sous le thème.

**Blocked by:** 11 — L'écran d'un thème et l'écran « Hors des thèmes »

**Status:** done

Règles : [spécification](../spec.md) TH16, TH42 ; maquette du [ticket 04](04-maquette-place-des-themes.md), variante B.

- [x] Souris : le thème survolé montre l'aperçu à droite de la liste : texte attendu, éléments par sorte, chacun cliquable, « Ouvrir ce thème » / *"Open this theme"*.
- [x] Clavier : le thème qui reçoit le focus montre le même aperçu ; ses éléments sont atteignables à la tabulation.
- [x] Écran tactile ou fenêtre étroite : un chevron sous chaque thème déplie la même liste.
- [x] Un élément cliqué s'ouvre comme depuis l'écran du thème (TH26).
- [x] Validation à la main : souris, clavier seul, fenêtre étroite.

## Commentaires

- 12.12.2026 — Réalisation, choix à confirmer à la validation :
  - avant tout survol, l'aperçu montre le thème 1 (comme la maquette) ; il reste sur le dernier thème survolé quand la souris quitte la liste ;
  - au clavier, l'aperçu suit le thème qui a le focus et vient juste après lui dans l'ordre de tabulation : Tab passe du thème à ses éléments, puis à « Ouvrir ce thème », puis au thème suivant ;
  - aperçu : le texte « Ce qui est attendu de vous », puis chaque sorte non vide avec son nombre et ses éléments (référence, titre, statut) ; un thème vide affiche « Rien pour l'instant » ; « Hors des thèmes » n'a pas d'aperçu ;
  - le chevron apparaît quand la place manque pour l'aperçu à droite (moins d'environ 48 rem de large) ou sur un écran sans survol ; la liste dépliée n'a pas de bouton « Ouvrir ce thème » (le thème lui-même l'ouvre) ;
  - libellé du chevron pour les lecteurs d'écran et en info-bulle, non prévu par TH42 : « Afficher les éléments : {nom du thème} » / *"Show the items: {theme name}"*.
- 12.12.2026 — Validé par la responsable fonctionnelle, avec ces choix gardés tels quels (et « Précédent » qui ramène au Parcours après un élément ouvert depuis l'aperçu).
