# 13: Liste au passage sur l'onglet « Thèmes »

**What to build:** Sur l'onglet « Thèmes » du Parcours, en passant sur un thème à la souris, ou en lui donnant le focus au clavier, on voit à côté de la liste ce qui est attendu et ses éléments par sorte, chacun cliquable, avec « Ouvrir ce thème ». Sur un écran tactile ou étroit, un chevron déplie la même liste sous le thème.

**Blocked by:** 11 — L'écran d'un thème et l'écran « Hors des thèmes »

**Status:** ready-for-agent

Règles : [spécification](../spec.md) TH16, TH42 ; maquette du [ticket 04](04-maquette-place-des-themes.md), variante B.

- [ ] Souris : le thème survolé montre l'aperçu à droite de la liste : texte attendu, éléments par sorte, chacun cliquable, « Ouvrir ce thème » / *"Open this theme"*.
- [ ] Clavier : le thème qui reçoit le focus montre le même aperçu ; ses éléments sont atteignables à la tabulation.
- [ ] Écran tactile ou fenêtre étroite : un chevron sous chaque thème déplie la même liste.
- [ ] Un élément cliqué s'ouvre comme depuis l'écran du thème (TH26).
- [ ] Validation à la main : souris, clavier seul, fenêtre étroite.
