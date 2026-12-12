# 14: Bulles d'aide de la colonne de gauche

**What to build:** Chaque entrée de la colonne de gauche a une bulle qui dit à quoi elle sert ; pour un élément, elle nomme aussi son ou ses thèmes, ou « Hors des thèmes ». La bulle apparaît après un arrêt d'environ 0,7 s, ne gêne jamais la navigation, suit le focus au clavier et n'apparaît pas sur un écran tactile. Un interrupteur « Bulles d'aide », près du choix de la langue, les désactive et les réactive pour la personne.

**Blocked by:** 08 — Module commun des thèmes ; 09 — Le Parcours, écran d'accueil de l'initiative ; 10 — Réglages de la personne

**Status:** done (validé par la responsable fonctionnelle le 12.12.2026)

Règles : [spécification](../spec.md) TH30 à TH32, TH40 ; textes de [06-textes-des-themes.md](../assets/06-textes-des-themes.md) (bulles des entrées fixes, des éléments, interrupteur). Aspect : maquette du ticket 04 (branche `prototype/themes`).

- [x] Bulle pour « Parcours », la racine, chaque branche (Parties prenantes, Besoins, Exigences, Tickets, « Sans Epic », Pages, Équipe), Assistant, Mes actions, Référentiel BABOK, Administration et « Rechercher » ; aucune pour les onglets du Parcours (TH30).
- [x] Bulle d'un élément : titre (la sorte ; pour un ticket non Epic, son type), texte, puis une ligne par thème (« Thème 5 · Décrire les exigences ») ou « Hors des thèmes », d'après le module commun (TH31).
- [x] Un seul composant de bulle, réutilisé au ticket 15 : délai réglable, à droite de la colonne sans cacher l'arborescence, laisse passer les clics, se ferme au moindre geste (mouvement, clic, défilement, Échap) ; au clavier, suit le focus ; jamais sur écran tactile (TH32).
- [x] Délai d'environ 0,7 s pour ces bulles (TH32).
- [x] Interrupteur « Bulles d'aide » / *"Help tips"* près du choix de la langue, enregistré dans le réglage de la personne (ticket 10) ; activé par défaut (TH32).
- [x] Textes en français et en anglais (TH40).
- [x] Validation à la main : survol, clavier, interrupteur retrouvé sur un autre navigateur, navigation rapide non gênée.

## Commentaires

- 12.12.2026 — Réalisé, en attente de validation. Choix d'affichage soumis à la responsable :
  - « Rechercher » est dans la barre du haut : sa bulle s'affiche sous le bouton ;
  - fenêtre trop étroite pour placer la bulle à droite de la colonne : pas de bulle, pour ne jamais cacher l'arborescence (TH32) ;
  - entrées fixes : la bulle porte aussi le nom de l'entrée en titre, comme la maquette ;
  - tant que le compte n'est pas lu, ni bulle ni interrupteur (quelques instants à l'ouverture).
- 12.12.2026 — Validé par la responsable fonctionnelle ; les quatre choix d'affichage sont confirmés.
