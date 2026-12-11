# 15: Icônes de l'approche d'analyse et de l'Extension Agile

**What to build:** Dans la colonne de gauche, sous le choix de l'initiative, deux icônes montrent sur tous les écrans de l'initiative son approche d'analyse et si l'Extension Agile est activée. Leur bulle donne l'état et ce qu'il implique ; elle n'est jamais coupée par l'interrupteur « Bulles d'aide ». Un clic ouvre la fiche de l'initiative.

**Blocked by:** 14 — Bulles d'aide de la colonne de gauche

**Status:** ready-for-agent

Règles : [spécification](../spec.md) TH33 à TH37, TH41 ; textes et aspect du [ticket 07](07-approche-et-extension-agile-visibles.md) (maquette `prototype/themes`, emplacement 2).

- [ ] Deux icônes seules, sans mot, sous le choix de l'initiative, au-dessus de l'entrée « Parcours », sur tous les écrans de l'initiative (TH33).
- [ ] Approche : Gantt (prédictive), flèche en boucle (adaptative), cercle en pointillés (non choisie). Extension Agile : éclair (activée), éclair barré en pointillés (désactivée). Toujours affichées (TH34).
- [ ] Clic : ouvre la fiche de l'initiative (TH35).
- [ ] Bulle (composant du ticket 14) : délai d'environ 0,4 s, au survol ou au focus ; texte de l'état, puis « Cliquez pour ouvrir la fiche de l'initiative. » ; jamais coupée par l'interrupteur ; pas sur écran tactile ; le texte sert de libellé aux lecteurs d'écran (TH36, TH41).
- [ ] L'icône change dès que le propriétaire change l'approche ou l'Extension Agile ; rien d'autre ne change (TH37).
- [ ] Validation à la main : les cinq états, clavier, interrupteur coupé.
