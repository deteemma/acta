# 15: Icônes de l'approche d'analyse et de l'Extension Agile

**What to build:** Dans la colonne de gauche, sous le choix de l'initiative, deux icônes montrent sur tous les écrans de l'initiative son approche d'analyse et si l'Extension Agile est activée. Leur bulle donne l'état et ce qu'il implique ; elle n'est jamais coupée par l'interrupteur « Bulles d'aide ». Un clic ouvre la fiche de l'initiative.

**Blocked by:** 14 — Bulles d'aide de la colonne de gauche

**Status:** done (validé par la responsable fonctionnelle le 12.12.2026)

Règles : [spécification](../spec.md) TH33 à TH37, TH41 ; textes et aspect du [ticket 07](07-approche-et-extension-agile-visibles.md) (maquette `prototype/themes`, emplacement 2).

- [x] Deux icônes seules, sans mot, sous le choix de l'initiative, au-dessus de l'entrée « Parcours », sur tous les écrans de l'initiative (TH33).
- [x] Approche : Gantt (prédictive), flèche en boucle (adaptative), cercle en pointillés (non choisie). Extension Agile : éclair (activée), éclair barré en pointillés (désactivée). Toujours affichées (TH34).
- [x] Clic : ouvre la fiche de l'initiative (TH35).
- [x] Bulle (composant du ticket 14) : délai d'environ 0,4 s, au survol ou au focus ; texte de l'état, puis « Cliquez pour ouvrir la fiche de l'initiative. » ; jamais coupée par l'interrupteur ; pas sur écran tactile ; le texte sert de libellé aux lecteurs d'écran (TH36, TH41).
- [x] L'icône change dès que le propriétaire change l'approche ou l'Extension Agile ; rien d'autre ne change (TH37).
- [x] Validation à la main : les cinq états, clavier, interrupteur coupé.

## Commentaires

- 12.12.2026 — Réalisé, en attente de validation. Choix d'affichage soumis à la responsable :
  - pour les lecteurs d'écran, l'icône porte le titre de la bulle (« Approche d'analyse : prédictive. ») ; le reste de la bulle leur est lu quand elle apparaît au focus ;
  - « pointillés » : comme dans la maquette, l'icône « non choisie » ou « désactivée » a un contour en pointillés et une couleur atténuée ; l'éclair barré lui-même est en trait plein (seul dessin disponible), et le cercle « non choisie » est donc en pointillés dans un contour en pointillés ;
  - comme les bulles d'aide, la bulle ne s'affiche pas si la fenêtre est trop étroite pour la placer à droite de la colonne (colonne superposée) : l'icône n'y a alors que son libellé pour les lecteurs d'écran. Si la bulle doit y rester visible, il faudra la placer sous l'icône, au-dessus du haut de l'arborescence.
- 12.12.2026 — Validé tel quel par la responsable fonctionnelle ; les pointillés (contour) et l'absence de bulle en fenêtre étroite sont confirmés.
