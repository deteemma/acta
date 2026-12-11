# Approche d'analyse et Extension Agile visibles dans l'initiative

Type: prototype
Status: resolved
Label: wayfinder:prototype
Blocked by: 06

## Question

Comment l'utilisateur voit-il, sans ouvrir la fiche de l'initiative, l'approche d'analyse de son initiative et si l'Extension Agile est activée ? La responsable demande une icône pour chacune, avec sa bulle d'aide (séance du 11.12.2026, ticket [Textes d'explication des thèmes](06-textes-d-explication.md)) : les textes des thèmes 3, 5, 6 et 8 disent « En approche adaptative… », et l'utilisateur doit savoir si cela le concerne.

À trancher sur une maquette :

- l'emplacement : en-tête du Parcours, en-tête de toute l'initiative, écran d'un thème ;
- ce qui s'affiche quand l'approche n'est pas choisie ;
- ce que fait un clic sur une icône (ouvrir la fiche de l'initiative ou rien) ;
- le texte des deux bulles, en français et en anglais, selon les règles de forme du ticket 06.

Aujourd'hui, l'approche et l'Extension Agile ne s'affichent que dans la fiche de l'initiative (`web/src/initiative-sheet.tsx`). Le ticket [Parcours unique ou adapté](03-parcours-unique-ou-adapte.md) reste vrai : ni l'une ni l'autre ne change le contenu du Parcours.

## Avancement

- **11.12.2026** : maquette jetable sur la branche `prototype/themes` (commit `7362f96`, à ne pas fusionner), dans la vraie coque, variante B du ticket 04, sur https://acta.localhost (initiative ISSUE14). Les textes des thèmes y sont ceux validés au ticket 06. Deux icônes : l'approche (prédictive : diagramme de Gantt ; adaptative : flèche en boucle ; non choisie : cercle pointillé) et l'Extension Agile (éclair ; barré si désactivée). La barre du bas change l'**emplacement** (← →) :
  - **1** : en-tête du Parcours et de chaque thème ;
  - **2** : colonne de gauche, sous le choix de l'initiative, sur tous les écrans ;
  - **3** : barre du haut, à côté de « Rechercher », sur tous les écrans de l'initiative ;
  - **4** : comme 1, et la phrase « En approche adaptative… » des thèmes 3, 5, 6 et 8 est encadrée et suivie d'une mention : « Votre initiative est en approche adaptative : cela vous concerne. », « … prédictive : cela ne vous concerne pas. » (phrase grisée) ou « L'approche de votre initiative n'est pas encore choisie (fiche de l'initiative). ».
  La barre simule aussi, sans rien enregistrer : l'approche (celle de l'initiative, non choisie, prédictive, adaptative), l'Extension Agile (celle de l'initiative, activée, désactivée), l'icône affichée ou non quand l'approche n'est pas choisie ou l'Extension désactivée, l'icône seule ou suivie d'un mot, et le clic (ouvre la fiche de l'initiative, ou montre seulement la bulle).
  Bulles proposées (apparaissent après 0,4 s de survol ; au clavier, au focus) :

  | Icône | FR | EN |
  |---|---|---|
  | Prédictive | **Approche d'analyse : prédictive.** Vous analysez l'essentiel au début de l'initiative, avant la réalisation. Les phrases « En approche adaptative… » des thèmes ne vous concernent pas. | **Analysis approach: predictive.** You analyse most of the work at the start of the initiative, before delivery. The theme sentences beginning “In an adaptive approach…” do not apply to you. |
  | Adaptative | **Approche d'analyse : adaptative.** Vous analysez par cycles courts, au fil de la réalisation. Les phrases « En approche adaptative… » des thèmes vous concernent. | **Analysis approach: adaptive.** You analyse in short cycles, as delivery goes on. The theme sentences beginning “In an adaptive approach…” apply to you. |
  | Non choisie | **Approche d'analyse : pas encore choisie.** Choisissez-la dans la fiche de l'initiative (thème 1 · Organiser le travail) : vous saurez alors si les phrases « En approche adaptative… » vous concernent. | **Analysis approach: not chosen yet.** Choose it in the initiative record (theme 1 · Organise the work): you will then know whether the sentences beginning “In an adaptive approach…” apply to you. |
  | Agile activée | **Extension Agile : activée.** Vous pouvez rattacher une technique agile à une action (Extension Agile du BABOK). | **Agile Extension: enabled.** You can attach an agile technique to an action (BABOK Agile Extension). |
  | Agile désactivée | **Extension Agile : désactivée.** Le propriétaire de l'initiative peut l'activer dans la fiche de l'initiative. | **Agile Extension: disabled.** The initiative owner can enable it in the initiative record. |

  Si le clic ouvre la fiche, la bulle ajoute « Cliquez pour ouvrir la fiche de l'initiative. ». Interface de la maquette en français seulement (bulles en anglais si la langue est l'anglais).
  En attente du choix de la responsable.

## Réponse

Validée par la responsable fonctionnelle le 11.12.2026. Maquette conservée sur la branche jetable `prototype/themes` (commit `7362f96`, à ne pas fusionner).

### Règles

1. **Emplacement 2** : deux icônes dans la colonne de gauche, sous le choix de l'initiative, visibles sur tous les écrans de l'initiative affichée. L'une montre l'approche d'analyse, l'autre l'Extension Agile.
2. **Approche d'analyse** : une icône pour prédictive (diagramme de Gantt), une pour adaptative (flèche en boucle) ; si l'approche n'est pas choisie, un cercle en pointillés.
3. **Extension Agile** : un éclair si elle est activée ; un éclair barré, en pointillés, si elle est désactivée.
4. Une icône est toujours affichée, même quand l'approche n'est pas choisie ou que l'Extension est désactivée.
5. **Icône seule**, sans mot à côté : le sens est donné par la bulle.
6. **Bulle** : au survol de la souris ou au focus du clavier, elle donne l'état et ce qu'il implique (textes ci-dessous), puis « Cliquez pour ouvrir la fiche de l'initiative. ».
7. **Clic** : ouvre la fiche de l'initiative.
8. Rien d'autre ne change : la phrase « En approche adaptative… » des thèmes 3, 5, 6 et 8 reste telle quelle, sans mention ajoutée ; le Parcours reste le même pour toutes les initiatives (ticket [Parcours unique ou adapté](03-parcours-unique-ou-adapte.md)).

### Textes des bulles (validés tels quels)

| Icône | FR | EN |
|---|---|---|
| Prédictive | **Approche d'analyse : prédictive.** Vous analysez l'essentiel au début de l'initiative, avant la réalisation. Les phrases « En approche adaptative… » des thèmes ne vous concernent pas. | **Analysis approach: predictive.** You analyse most of the work at the start of the initiative, before delivery. The theme sentences beginning “In an adaptive approach…” do not apply to you. |
| Adaptative | **Approche d'analyse : adaptative.** Vous analysez par cycles courts, au fil de la réalisation. Les phrases « En approche adaptative… » des thèmes vous concernent. | **Analysis approach: adaptive.** You analyse in short cycles, as delivery goes on. The theme sentences beginning “In an adaptive approach…” apply to you. |
| Non choisie | **Approche d'analyse : pas encore choisie.** Choisissez-la dans la fiche de l'initiative (thème 1 · Organiser le travail) : vous saurez alors si les phrases « En approche adaptative… » vous concernent. | **Analysis approach: not chosen yet.** Choose it in the initiative record (theme 1 · Organise the work): you will then know whether the sentences beginning “In an adaptive approach…” apply to you. |
| Agile activée | **Extension Agile : activée.** Vous pouvez rattacher une technique agile à une action (Extension Agile du BABOK). | **Agile Extension: enabled.** You can attach an agile technique to an action (BABOK Agile Extension). |
| Agile désactivée | **Extension Agile : désactivée.** Le propriétaire de l'initiative peut l'activer dans la fiche de l'initiative. | **Agile Extension: disabled.** The initiative owner can enable it in the initiative record. |
| (toutes) | Cliquez pour ouvrir la fiche de l'initiative. | Click to open the initiative record. |

### À trancher dans la spécification (ticket 05)

- L'interrupteur « Bulles d'aide » (ticket 04, règle 13) désactive-t-il aussi ces deux bulles ?
- Délai d'apparition : 0,4 s dans la maquette, 0,7 s pour les bulles de l'arborescence (ticket 04, règle 12) ; un seul délai ?
- Écran tactile : le clic ouvrant la fiche, la bulle n'y apparaît pas ; l'icône garde son nom pour les lecteurs d'écran (titre de la bulle).

### Choix écartés

- **1**, en-tête du Parcours et de chaque thème : invisible sur les autres écrans de l'initiative.
- **3**, barre du haut à côté de « Rechercher ».
- **4**, phrase « En approche adaptative… » marquée d'une mention « cela vous concerne » ou grisée.
- Rien d'affiché quand l'approche n'est pas choisie ou l'Extension désactivée ; icône suivie d'un mot ; clic qui montre seulement la bulle.
