# 11: L'écran d'un thème et l'écran « Hors des thèmes »

**What to build:** Choisir un thème ouvre son écran : « Ce qui est attendu de vous », repliable pour la personne, avec ses tâches BABOK ; une section par sorte d'élément avec la liste et le statut de chaque élément et « Ouvrir la liste complète » ; au thème 1, les liens vers la fiche et l'Équipe ; en bas, les thèmes voisins. « Hors des thèmes » a son écran de même forme. La création depuis un thème arrive au ticket 12.

**Blocked by:** 09 — Le Parcours, écran d'accueil de l'initiative ; 10 — Réglages de la personne

**Status:** ready-for-agent

Règles : [spécification](../spec.md) TH19 à TH22 (sans « Ajouter »), TH24 à TH26, TH40, TH42 ; textes de [06-textes-des-themes.md](../assets/06-textes-des-themes.md). Aspect : écran du thème de la maquette (ticket 04), validé tel quel.

- [x] En-tête : « Thème {n} », nom ; fil d'Ariane « {initiative} › Parcours », qui ramène à la fiche et au Parcours, onglet « Thèmes » (TH19).
- [x] « Ce qui est attendu de vous » : texte du thème, phrase « En approche adaptative… » dans le même paragraphe (thèmes 3, 5, 6, 8), tâches BABOK avec section et nom, liens vers le référentiel (TH20, TH40).
- [x] Repli et dépli : un seul choix pour tous les thèmes et « Hors des thèmes », enregistré dans le réglage de la personne (ticket 10) ; déplié par défaut (TH20).
- [x] Thème 1 : liens « Fiche de l'initiative » et « Équipe » (TH21).
- [x] Sections par sorte, dans l'ordre de TH1 : nombre, éléments (référence, titre, statut ; tickets fermés compris), « Rien pour l'instant » ou « Aucune action dans ce thème » (TH22).
- [x] « Ouvrir la liste complète » : liste de l'arborescence de la sorte ; pour un ticket, liste des tickets filtrée sur son type, « Ouverts et fermés » ; Parties prenantes : « Liste et matrice influence × intérêt » (TH22).
- [x] Thème précédent et suivant en bas ; rien avant le 1 ni après le 8 (TH24).
- [x] Écran « Hors des thèmes » : bloc « Ce que vous trouvez ici », sections Epics, Autres tickets (titre précédé du type), Pages ; sans tâches, surtitre ni voisins (TH25).
- [x] Un élément ouvert depuis un thème garde son fil d'Ariane de l'arborescence ; « Précédent » ramène au thème (TH26).
- [x] Le lien « Hors des thèmes » et les thèmes de l'onglet « Thèmes » (ticket 09) ouvrent ces écrans.
- [x] Textes en français et en anglais (TH40, TH42).
- [ ] Validation à la main : chaque thème d'ISSUE14, une initiative neuve, repli retrouvé sur un autre navigateur.

## Commentaires

- 11.12.2026 — Tranché par la responsable fonctionnelle : dans « Hors des thèmes », « Ouvrir la liste complète » de la section « Autres tickets » ouvre la liste des tickets sans filtre de type, état « Ouverts et fermés » (la section peut mêler plusieurs types ajoutés).
- 11.12.2026 — Réalisation : la liste des tickets ouverte depuis un thème a son adresse (`…/tickets/all/{type}`, ou `…/tickets/all` pour tous les types), pour qu'un rechargement garde le filtre.
