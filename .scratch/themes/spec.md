# Spécification — Le Parcours par thèmes sur le web

**Status:** ready-for-agent (validée par la responsable fonctionnelle le 11.12.2026, telle quelle ; découpée en tickets 08 à 16, découpage validé le même jour)

Cadré avec la responsable fonctionnelle du 10 au 11.12.2026 ([carte](map.md)) :
- [ticket 01 — Liste des thèmes et leur contenu](issues/01-liste-des-themes.md) ;
- [ticket 02 — Avancement d'un thème](issues/02-avancement-d-un-theme.md) ;
- [ticket 03 — Parcours unique ou adapté](issues/03-parcours-unique-ou-adapte.md) ;
- [ticket 04 — Maquette : place des thèmes dans l'écran](issues/04-maquette-place-des-themes.md), variante B ; maquette sur la branche jetable `prototype/themes` (à ne pas fusionner) ;
- [ticket 06 — Textes d'explication des thèmes](issues/06-textes-d-explication.md) ; les textes validés sont dans [06-textes-des-themes.md](assets/06-textes-des-themes.md), qui fait foi ;
- [ticket 07 — Approche d'analyse et Extension Agile visibles dans l'initiative](issues/07-approche-et-extension-agile-visibles.md) ;
- questions tranchées pendant la rédaction (11.12.2026) : voir à la fin.

Décisions d'architecture : [ADR-0021](../../docs/adr/0021-navigation-par-arborescence.md) (navigation par arborescence), dont le point 3 est remplacé par l'[ADR-0033](../../docs/adr/0033-parcours-ecran-d-accueil-de-l-initiative.md) (accepté le 11.12.2026) ; [ADR-0012](../../docs/adr/0012-referentiel-babok.md) (référentiel BABOK) et [ADR-0013](../../docs/adr/0013-multilingue.md) (tout texte en français et en anglais), inchangés.

Vocabulaire : [`CONTEXT.md`](../../CONTEXT.md), section « Parcours de l'initiative » — Thème, Thème utilisé, Parcours. _À ne pas confondre_ : Thème et Domaine de connaissance ; Thème utilisé et Tâche couverte.

## Problème

Un utilisateur a du mal à comprendre comment fonctionne ACTA. Le BA qui connaît mal le BABOK ne sait pas par où commencer : l'arborescence lui montre des Parties prenantes, des Besoins, des Exigences, des Tickets et des Pages, et le tableau de bord trente tâches BABOK, sans lui dire ce qu'on attend de lui. Le BA expérimenté, lui, est gêné par le nombre d'écrans à parcourir pour retrouver ce qui touche à un même moment du travail.

## Solution

Sur le web, l'écran d'accueil d'une initiative devient le **Parcours** : huit **thèmes**, dans un ordre conseillé, qui regroupent chacun en langage simple des tâches BABOK, les objets qu'on y manipule et les modèles de page proposés. Choisir un thème montre « Ce qui est attendu de vous », ses tâches, ses éléments avec leur statut, de quoi en ajouter, et les thèmes voisins. Aucun thème n'a d'état : ACTA affiche seulement combien d'éléments il contient. L'arborescence reste à gauche ; le Tableau de bord la quitte et devient deux onglets du Parcours. Chaque entrée de la colonne de gauche reçoit une bulle d'aide, désactivable par la personne, et deux icônes montrent l'approche d'analyse et l'Extension Agile de l'initiative. Le mobile ne change pas.

## Récits utilisateur

1. En tant que BA qui connaît mal le BABOK, je veux arriver sur le Parcours en choisissant une initiative, afin de voir tout de suite par où commencer.
2. En tant que BA, je veux voir les huit thèmes dans l'ordre conseillé, reliés par un fil, afin de comprendre l'enchaînement habituel du travail d'analyse.
3. En tant que BA, je veux pouvoir ouvrir n'importe quel thème à tout moment, afin de revenir sur un sujet, le BABOK n'étant pas linéaire.
4. En tant que BA, je veux voir pour chaque thème combien il contient d'éléments de chaque sorte, afin de savoir où en est l'initiative sans rien déclarer.
5. En tant que BA, je veux distinguer d'un coup d'œil un thème utilisé d'un thème non utilisé, sans alerte ni pourcentage, afin de ne pas croire qu'il faut remplir les huit.
6. En tant que BA, je veux voir, en passant sur un thème à la souris ou au clavier, ce qui est attendu et ses éléments, afin de choisir le bon thème sans l'ouvrir.
7. En tant que BA sur un écran tactile ou étroit, je veux un chevron qui déplie la même liste, afin d'avoir la même information sans survol.
8. En tant que BA, je veux lire « Ce qui est attendu de vous » dans chaque thème, en langage simple avec le terme du BABOK entre parenthèses, afin de comprendre ce que j'ai à faire et d'apprendre le vocabulaire.
9. En tant que BA expérimenté, je veux replier « Ce qui est attendu de vous » une fois pour toutes, sur tous mes appareils, afin de ne plus être gêné par un texte que je connais.
10. En tant que BA, je veux voir les tâches BABOK d'un thème et ouvrir leur fiche dans le référentiel, afin d'approfondir la méthode.
11. En tant que BA, je veux voir dans un thème la liste de ses éléments avec leur statut, et les ouvrir, afin de travailler sans chercher dans l'arborescence.
12. En tant que BA, je veux ajouter depuis un thème une action rattachée à une de ses tâches, ou un objet de ce thème, afin qu'il y apparaisse aussitôt.
13. En tant que BA, je veux voir les modèles de page proposés dans un thème et créer une page à partir de l'un d'eux, sachant qu'aucun n'est obligatoire, afin de produire le livrable attendu.
14. En tant que BA, je veux passer au thème précédent ou suivant depuis l'écran d'un thème, afin de suivre le parcours.
15. En tant que BA, je veux retrouver ce qui n'appartient à aucun thème (Epics, tickets d'un type ajouté par mon organisation, pages hors modèle d'un thème), afin de ne rien perdre de vue.
16. En tant que BA, je veux retrouver la couverture des tâches BABOK et les actions suggérées dans des onglets du Parcours, afin de garder ce que m'offrait le tableau de bord.
17. En tant que BA, je veux qu'un ancien lien vers le tableau de bord m'amène au bon onglet du Parcours, afin que mes favoris et les liens reçus marchent encore.
18. En tant que BA, je veux une bulle d'aide sur chaque entrée de la colonne de gauche, qui dise à quoi elle sert et, pour un élément, à quel thème il appartient, afin de comprendre ACTA en naviguant.
19. En tant que BA, je veux que la bulle ne gêne jamais ma navigation, afin de ne pas la subir.
20. En tant que BA expérimenté, je veux désactiver les bulles d'aide une fois pour toutes, sur tous mes appareils, et pouvoir les réactiver, afin de choisir mon confort.
21. En tant que BA, je veux voir en permanence l'approche d'analyse et l'Extension Agile de l'initiative, et ce qu'elles impliquent, afin de savoir si les phrases « En approche adaptative… » me concernent.
22. En tant que lecteur d'une initiative, partie prenante invitée comprise, je veux voir le Parcours comme les autres membres, sans boutons de création, afin de comprendre où en est le travail.
23. En tant que membre d'une initiative archivée, je veux consulter son Parcours, afin d'en garder la lecture.
24. En tant que responsable fonctionnelle, je veux que le Parcours soit le même pour toutes les initiatives et livré avec ACTA, afin de ne pas ajouter de paramétrage.

## Décisions

Les règles portent le préfixe **TH**. Les textes, en français et en anglais, sont ceux de [06-textes-des-themes.md](assets/06-textes-des-themes.md) et du [ticket 07](issues/07-approche-et-extension-agile-visibles.md), sauf les libellés d'interface de TH42, validés avec cette spécification.

### Les thèmes (tickets 01 et 03)

- **TH1** — **Huit thèmes**, livrés avec ACTA, dans cet ordre :

  | # | Français | Anglais | Tâches BABOK | Sortes d'éléments, dans l'ordre d'affichage | Modèles de page proposés |
  |---|---|---|---|---|---|
  | 1 | Organiser le travail | Organise the work | 3.1, 3.3, 3.4 | Actions, Pages ; liens vers la fiche de l'initiative et l'Équipe | Approche de l'analyse métier ; Approche de la gouvernance ; Approche de la gestion de l'information |
  | 2 | Connaître les parties prenantes | Know the stakeholders | 3.2, 4.5 | Parties prenantes, Actions, Pages | Approche d'engagement des parties prenantes |
  | 3 | Recueillir l'information | Gather information | 4.1, 4.2, 4.3, 4.4 | Questions, Actions, Pages | Plan d'activités d'élicitation ; Résultats d'élicitation |
  | 4 | Comprendre le besoin et fixer le cap | Understand the need and set the direction | 6.1, 6.2, 6.3, 6.4 | Besoins, Risques, Actions, Pages | Description de l'état actuel ; Description de l'état futur ; Valeur potentielle ; Stratégie de changement ; Portée de la solution |
  | 5 | Décrire les exigences | Describe the requirements | 5.1, 5.2, 7.1, 7.4 | Exigences, Scénarios Gherkin, Actions, Pages | Exigences spécifiées et modélisées ; Architecture des exigences |
  | 6 | Faire accepter les exigences | Get the requirements agreed | 5.3, 5.4, 5.5, 7.2, 7.3 | Exigences, Décisions, Demandes de changement, Actions, Pages | Aucun |
  | 7 | Choisir la solution | Choose the solution | 7.5, 7.6 | Décisions, Actions, Pages | Conception ; Options de conception ; Recommandation de solution |
  | 8 | Mesurer les résultats et faire le bilan | Measure results and review the work | 3.5, 8.1, 8.2, 8.3, 8.4, 8.5 | Actions, Pages | Évaluation de la performance de l'analyse métier ; Mesures de performance de la solution ; Analyse de la performance de la solution ; Limites de la solution ; Limites de l'entreprise ; Actions recommandées |

- **TH2** — **Un seul Parcours** : mêmes thèmes, même ordre, mêmes tâches, sortes d'éléments et modèles pour toutes les initiatives, quelles que soient l'approche d'analyse (prédictive, adaptative ou non choisie) et l'Extension Agile. Changer d'approche ou activer, désactiver l'Extension Agile ne change rien au Parcours. Ni l'administration ni le propriétaire ne modifient les thèmes. L'Extension Agile n'ajoute rien au Parcours ni à l'écran d'un thème : la technique agile d'une action se voit dans l'action.
- **TH3** — **L'ordre est un conseil** : tous les thèmes sont ouverts dès la création de l'initiative et le restent.

### Ce qui appartient à un thème (ticket 01)

- **TH4** — Une **tâche BABOK** appartient à un seul thème (TH1). Une **action** appartient au thème de sa tâche.
- **TH5** — Les **autres objets** appartiennent aux thèmes où leur sorte figure en TH1 : partie prenante (2), Question (3), besoin et Risque (4), exigence (5 et 6), scénario Gherkin (5), Décision (6 et 7), Demande de changement (6). Un objet visible dans deux thèmes n'est pas dupliqué : c'est le même, listé et compté dans les deux.
- **TH6** — Une **page** appartient au thème de la tâche qu'elle a reçue de son modèle à sa création, et que rien ne change ensuite. Seule exception : une page créée à partir du modèle livré « Conception » (tâche 5.1) appartient au thème 7. Modifier la tâche d'un modèle de l'administration, ou le désactiver, ne déplace aucune page déjà créée.
- **TH7** — **Hors des thèmes** : les Epics, les tickets d'un type ajouté par l'administration, les pages créées sans modèle ou depuis un modèle sans tâche. Ils n'ont aucun champ à remplir pour cela et restent dans l'arborescence.
- **TH8** — **Modèles proposés** dans un thème : les modèles actifs dont la tâche appartient au thème (TH4), y compris ceux qu'ajoute l'administration ; « Conception » est proposé dans le thème 7. Aucun n'est obligatoire. Un modèle désactivé n'est plus proposé. Un thème sans modèle actif n'en propose aucun (le thème 6, tel que livré).

### Chiffres d'un thème (ticket 02)

- **TH9** — Un thème **n'a pas d'état** : ni « En cours », ni « Fait », ni « Non concerné » ; personne n'a rien à déclarer.
- **TH10** — Un thème est **utilisé** dès qu'il contient au moins un élément (TH4 à TH6), quel qu'en soit le statut ; il redevient non utilisé si le dernier disparaît. La fiche de l'initiative et l'Équipe ne comptent pas. Un thème non utilisé reste visible et ouvert, sans alerte. Les initiatives existantes n'ont rien à faire : leurs thèmes apparaissent utilisés ou non d'après leur contenu.
- **TH11** — Un thème affiche **un nombre par sorte d'élément**, tous statuts confondus, tickets fermés compris (ex., au thème 2, « 6 parties prenantes · 4 actions · 1 page » : dans l’ordre des sortes du thème, TH1, confirmé le 11.12.2026), seulement pour les sortes non vides. Ce nombre est toujours égal à la liste de l'écran du thème. Un élément visible dans deux thèmes est compté dans les deux.
- **TH12** — **Aucune vue d'ensemble chiffrée** : ni pourcentage, ni barre de progression, ni « 5 thèmes sur 8 ». Les chiffres portent sur toute l'initiative, pas sur le travail de chacun.

### Le Parcours, écran d'accueil de l'initiative (ticket 04)

- **TH13** — Choisir une initiative dans le sélecteur ouvre son **Parcours**, onglet « Thèmes ». Une entrée « Parcours » / *"Journey"* se trouve au-dessus de l'arborescence, sous les deux icônes de TH33. La racine de l'arborescence ouvre toujours la fiche de l'initiative.
- **TH14** — Le Parcours a **trois onglets** : « Thèmes » (le premier, ouvert par défaut), « Tâches BABOK », « Actions suggérées ». Le Parcours, chaque onglet et chaque thème ont leur adresse (ADR-0021, point 8).
- **TH15** — **Onglet « Thèmes »** : les huit thèmes dans l'ordre, reliés par un fil, chacun avec son numéro, son nom et ses nombres (TH11). Un thème utilisé a son numéro plein ; un thème non utilisé a son numéro au trait et « Rien pour l'instant », sans alerte. Sous les huit thèmes, « Hors des thèmes », avec ses nombres et un lien vers son écran (TH25).
- **TH16** — **Liste au passage** : à la souris, le thème survolé montre, à côté de la liste des thèmes, ce qui est attendu et ses éléments par sorte, chacun cliquable, avec « Ouvrir ce thème ». Au clavier, le thème qui reçoit le focus fait de même. Sur un écran tactile ou étroit, un chevron déplie la même liste sous le thème.
- **TH17** — **Onglets « Tâches BABOK » et « Actions suggérées »** : le contenu des onglets du tableau de bord actuel, inchangé, non réparti par thème. Le bouton « Demander à l'assistant » reste dans l'en-tête et le dernier avis de l'assistant à côté des actions suggérées (décision « Maquette du panneau de l'assistant », point 2), sans assistant installé ni l'un ni l'autre n'apparaît (AS25). **Remplacé pour le dernier avis** par AO20 ([spécification « L'assistant qui oriente le BA »](../assistant-orientation/spec.md)) : le dernier avis des demandes n'est plus dans l'onglet « Actions suggérées », qui montre l'avis d'orientation quand il y en a un.
- **TH18** — Le nœud **« Tableau de bord » quitte l'arborescence** (ADR-0033). Une ancienne adresse du tableau de bord ouvre l'onglet correspondant du Parcours : « Tâches BABOK » pour l'adresse nue, « Actions suggérées » pour la sienne.

### L'écran d'un thème (ticket 04)

- **TH19** — **En-tête** : surtitre « Thème {n} », nom du thème ; fil d'Ariane « {initiative} › Parcours ». Les boutons du fil ramènent à la fiche de l'initiative et au Parcours (onglet « Thèmes »).
- **TH20** — **« Ce qui est attendu de vous »** : le texte du thème (TH40), puis ses tâches BABOK, chacune avec sa section et son nom, lien vers sa fiche dans le référentiel. Le bloc se replie et se déplie ; le choix vaut pour les huit thèmes et « Hors des thèmes », pour la personne, sur tous ses appareils. Il est déplié par défaut, y compris pour les utilisateurs existants.
- **TH21** — **Thème 1** : sous ce bloc, deux liens, « Fiche de l'initiative » et « Équipe ».
- **TH22** — **Une section par sorte d'élément** (TH1, dans l'ordre), avec son nombre, la liste de ses éléments du thème (référence, titre, statut pour une exigence ou un ticket ; tickets fermés compris), et :
  - « Ouvrir la liste complète », si la liste n'est pas vide : la liste de l'arborescence pour cette sorte, qui montre toute l'initiative et non le seul thème — Parties prenantes (« Liste et matrice influence × intérêt »), Besoins, Exigences (aussi pour les scénarios), Pages ; pour un ticket, la liste des tickets filtrée sur son type (Action, Question, Risque, Décision, Demande de changement), état « Ouverts et fermés » ;
  - « Ajouter », pour un propriétaire ou un contributeur d'une initiative non archivée (TH28) : voir TH23 ;
  - une liste vide affiche « Rien pour l'instant » ; la section des actions, « Aucune action dans ce thème ».
- **TH23** — **Ajouter depuis un thème** ouvre la fenêtre de création habituelle (ADR-0021, point 9) :
  - action : la tâche ne se choisit que parmi celles du thème ; s'il n'y en a qu'une, elle est déjà choisie ;
  - Question, Risque, Décision, Demande de changement : le type est déjà choisi ;
  - partie prenante, besoin, exigence : la fenêtre habituelle ;
  - scénario Gherkin : pas de bouton (un scénario s'ajoute dans son exigence) ;
  - page : pas de bouton « Ajouter » ; sous la liste des pages, « Modèles proposés, aucun n'est obligatoire : », puis un bouton par modèle proposé (TH8), qui ouvre la création d'une page à partir de ce modèle. Le thème 6, sans modèle, n'a rien à créer sous Pages. Une page vierge se crée depuis l'arborescence.

  Une fois enregistré, l'élément s'ouvre dans l'écran de données, comme partout ; « Annuler » ou ✕ dans la fenêtre laisse sur l'écran du thème.
- **TH24** — **Bas de l'écran** : le thème précédent et le suivant (« ← {n}. {nom} », « {n}. {nom} → ») ; ni précédent au thème 1, ni suivant au thème 8.
- **TH25** — **Écran « Hors des thèmes »** : même forme, avec le titre de bloc « Ce que vous trouvez ici » et le texte de TH40, sans tâches, sans surtitre et sans thèmes voisins. Sections : Epics (« Ajouter » crée un Epic), Autres tickets (titre précédé de leur type ; pas de bouton, ils se créent depuis Tickets), Pages (« Ajouter » crée une page vierge).
- **TH26** — Un **élément ouvert depuis un thème** garde son fil d'Ariane de l'arborescence (ex. « {initiative} › Exigences › EX-003 ») ; « Précédent » du navigateur ramène au thème.

### Droits

- **TH27** — **Tout membre** voit le Parcours, ses trois onglets, les thèmes, leurs chiffres, leurs textes, les bulles et les icônes : propriétaire, contributeur, lecteur (une partie prenante invitée est un lecteur).
- **TH28** — **Lecteur, ou initiative archivée** : ni « Ajouter » ni modèles proposés ; tout le reste est identique. Les actions suggérées restent consultables sans être créées, comme aujourd'hui.
- **TH29** — Rien ne change pour l'administrateur non membre : il ne voit pas le contenu d'une initiative, ni donc son Parcours ; d'une initiative sans propriétaire actif, il ne voit toujours que le nom, le code et les membres.

### Bulles d'aide (tickets 04 et 06)

- **TH30** — **Chaque entrée de la colonne de gauche** a une bulle d'aide qui dit à quoi elle sert : « Parcours », la racine (fiche de l'initiative), chaque branche (Parties prenantes, Besoins, Exigences, Tickets, « Sans Epic », Pages, Équipe), les entrées du bas (Assistant, Mes actions, Référentiel BABOK, Administration) et « Rechercher ». Aucune pour les onglets du Parcours.
- **TH31** — **Bulle d'un élément** (partie prenante, besoin, exigence, scénario, page, Epic, autre ticket) : son titre (la sorte ; pour un ticket autre qu'un Epic, son type), son texte, puis son ou ses thèmes, une ligne chacun : « Thème 5 · Décrire les exigences », ou « Hors des thèmes » (TH4 à TH7).
- **TH32** — **Comportement** : la bulle apparaît après environ 0,7 s d'arrêt du pointeur, à droite de la colonne sans cacher l'arborescence ; elle laisse passer les clics et se ferme au moindre geste (mouvement, clic, défilement, Échap). Au clavier, elle suit le focus. Sur un écran tactile, elle n'apparaît pas.

  **Interrupteur « Bulles d'aide »** / *"Help tips"*, près du choix de la langue : il désactive et réactive les bulles d'aide de TH30 et TH31. Il vaut pour la personne, sur tous ses appareils ; les bulles sont activées par défaut, y compris pour les utilisateurs existants. Il ne touche pas aux bulles des deux icônes (TH36).

### Approche d'analyse et Extension Agile (ticket 07)

- **TH33** — **Deux icônes** dans la colonne de gauche, sous le choix de l'initiative, sur tous les écrans de l'initiative affichée : l'approche d'analyse, puis l'Extension Agile. Icône seule, sans mot.
- **TH34** — **Approche** : diagramme de Gantt pour prédictive, flèche en boucle pour adaptative, cercle en pointillés si elle n'est pas choisie. **Extension Agile** : un éclair si elle est activée, un éclair barré en pointillés si elle est désactivée. Une icône est toujours affichée.
- **TH35** — **Clic** : ouvre la fiche de l'initiative.
- **TH36** — **Bulle** : au survol (après environ 0,4 s) ou au focus du clavier, l'état et ce qu'il implique, puis « Cliquez pour ouvrir la fiche de l'initiative. » (textes du ticket 07). L'interrupteur « Bulles d'aide » ne la coupe jamais : c'est le seul libellé de l'icône. Sur un écran tactile, elle n'apparaît pas ; l'icône garde ce libellé pour les lecteurs d'écran.
- **TH37** — La phrase « En approche adaptative… » des thèmes 3, 5, 6 et 8 reste la même pour toutes les initiatives, sans mention ajoutée.

### Ce qui ne change pas

- **TH38** — L'arborescence garde ses autres branches et leur contenu (ADR-0021, points 4 à 6), ses comptes et ses adresses. Les écrans de données, leurs onglets et la fiche de l'initiative ne changent pas, sauf les deux icônes de TH33.
- **TH39** — **Le mobile** garde sa navigation : ni Parcours, ni bulles, ni icônes. L'API change pour les deux réglages de la personne (TH20, TH32), et la liste des pages de l'initiative renvoie aussi la tâche et le modèle de chaque page (décision « Données ») : le tout est ajouté sans rien retirer, sans effet sur le mobile.

### Textes

- **TH40** — « Ce qui est attendu de vous » / *"What is expected of you"*, le texte de chaque thème et de « Hors des thèmes », les bulles des entrées fixes et des éléments, et l'interrupteur : [06-textes-des-themes.md](assets/06-textes-des-themes.md), tels quels. La phrase « En approche adaptative… » suit le texte du thème, dans le même paragraphe.
- **TH41** — Bulles des deux icônes : [ticket 07](issues/07-approche-et-extension-agile-visibles.md), tableau « Textes des bulles », tels quels.
- **TH42** — **Libellés d'interface** (validés le 11.12.2026) :

  | Où | Français | Anglais |
  |---|---|---|
  | Entrée de la colonne, titre de l'écran | Parcours | Journey |
  | Onglets du Parcours | Thèmes · Tâches BABOK · Actions suggérées | Themes · BABOK tasks · Suggested actions |
  | Surtitre d'un thème, ligne d'une bulle | Thème {n} | Theme {n} |
  | Thème non utilisé, liste vide | Rien pour l'instant | Nothing yet |
  | Section des actions vide | Aucune action dans ce thème. | No actions in this theme. |
  | Liste au passage | Ouvrir ce thème | Open this theme |
  | Section d'un thème | Ouvrir la liste complète | Open the full list |
  | Section Parties prenantes | Liste et matrice influence × intérêt | List and influence × interest matrix |
  | Section d'un thème | Ajouter | Add |
  | Sous les pages | Modèles proposés, aucun n'est obligatoire : | Suggested templates, none is required: |
  | Titre du bloc de « Hors des thèmes » | Ce que vous trouvez ici | What you will find here |
  | Sections | Actions, Parties prenantes, Questions, Besoins, Risques, Exigences, Scénarios Gherkin, Décisions, Demandes de changement, Epics, Autres tickets, Pages | Actions, Stakeholders, Questions, Needs, Risks, Requirements, Gherkin scenarios, Decisions, Change requests, Epics, Other tickets, Pages |
  | Nombres (singulier · pluriel) | 1 action · 4 actions ; 1 partie prenante · 6 parties prenantes ; 1 question ; 1 besoin ; 1 risque ; 1 exigence ; 1 scénario ; 1 décision ; 1 demande de changement ; 1 Epic ; 1 autre ticket ; 1 page | 1 action · 4 actions ; 1 stakeholder · 6 stakeholders ; 1 question ; 1 need ; 1 risk ; 1 requirement ; 1 scenario ; 1 decision ; 1 change request ; 1 Epic ; 1 other ticket ; 1 page |
  | Textes qui nomment le tableau de bord | « décomptes du tableau de bord » → « décomptes du Parcours » ; « Les actions suggérées du tableau de bord » → « Les actions suggérées du Parcours » | "dashboard counts" → "Journey counts" ; "suggested actions on the dashboard" → "suggested actions in the Journey" |

  Anglais britannique (ticket 06, règle 7). Les nombres s'accordent dans les deux langues.

## Décisions d'implémentation

- **Module commun des thèmes** (dans `@app/shared`) : la définition des huit thèmes (TH1), et des fonctions pures, sans React ni réseau : thème d'une tâche, thèmes d'un élément (TH4 à TH7, exception « Conception » par l'identifiant du modèle livré), modèles proposés d'un thème (TH8), éléments d'un thème par sorte et leurs nombres (TH10, TH11), libellé des nombres. Le web et les bulles (TH31) s'en servent ; le mobile ne l'utilise pas.
- **Données** : le thème d'une page se lit dans la tâche (`task_id`) et le modèle (`template_id`) qu'elle a reçus à sa création ; la liste des pages de l'initiative doit les fournir sans une lecture par page (la maquette lisait chaque page). Celle des actions fournit déjà leur tâche.
- **Réglages de la personne** : deux valeurs gardées pour l'utilisateur, comme sa langue : bulles d'aide activées (par défaut oui) et « Ce qui est attendu de vous » replié (par défaut non). Une migration ajoute les deux colonnes à `app_user` ; l'écran du compte (« moi ») les lit et les modifie. Aucune autre permission : chacun ne modifie que les siennes.
- **Adresses** : le Parcours, ses onglets, chaque thème et « Hors des thèmes » ont une adresse ; les adresses du tableau de bord se lisent encore et mènent au Parcours (TH18). Le nœud `dashboard` disparaît de l'arborescence.
- **Création depuis un thème** : la fenêtre de création d'une action accepte une liste de tâches restreinte ; celle d'un ticket, un type déjà choisi ; celle d'une page, un modèle déjà choisi. Aucune règle de l'API ne change.
- **Bulles** : un seul composant de bulle pour les entrées de la colonne (délai 0,7 s, interrupteur) et pour les icônes (délai 0,4 s, toujours active).
- **Textes** : nouvelles clés de traduction pour les textes de TH40 à TH42 ; les clés propres au nœud « Tableau de bord » de l'arborescence disparaissent.
- La maquette de la branche `prototype/themes` sert de référence d'aspect ; son code n'est pas repris tel quel.

## Décisions de test

- Un bon test vérifie un comportement visible de l'extérieur (ce qu'un thème contient et compte, ce qui s'affiche, ce qui est permis), jamais la forme interne.
- **Module commun des thèmes** : tests unitaires. Cas à couvrir : chaque tâche dans un seul thème ; action selon sa tâche ; exigence et Décision dans deux thèmes, comptées dans les deux ; page selon sa tâche figée, « Conception » au thème 7, page sans modèle et modèle sans tâche hors des thèmes ; tâche d'un modèle changée après coup (la page ne bouge pas) ; modèle désactivé (plus proposé, page restée) ; Epic et type ajouté par l'administration hors des thèmes ; tickets fermés comptés ; thème qui redevient non utilisé ; fiche et Équipe non comptées ; libellé des nombres au singulier et au pluriel dans les deux langues.
- **Adresses** : tests des adresses du Parcours, des thèmes et des anciennes adresses du tableau de bord, sur le modèle des tests existants des écrans.
- **API** : une section de `scripts/tester-roles.sh` pour les deux réglages de la personne : chacun lit et modifie les siens, lecteur compris ; personne ne modifie ceux d'un autre.
- **Écrans du web** : validation à la main sur acta.localhost, avec une initiative fournie (ISSUE14) et une initiative neuve, en propriétaire et en lecteur, à la souris, au clavier et en fenêtre étroite.

## Hors périmètre

- **Le mobile** : il garde sa navigation (décision du 10.12.2026).
- **L'assistant dans un thème** (éléments pertinents proposés au BA), l'avis d'orientation automatique et partagé, le questionnement du BA par l'assistant : carte de l'assistant, à tracer (décisions du 10 et du 11.12.2026). Le Parcours garde seulement le bouton « Demander à l'assistant » et le dernier avis (TH17).
- Un état de thème, un pourcentage ou une barre d'avancement (ticket 02).
- Des thèmes paramétrables par l'administration ou le propriétaire, ou qui varient selon l'approche ou l'Extension Agile (tickets 01 et 03).
- Répartir les tâches BABOK ou les actions suggérées par thème (ticket 04).
- Des bulles d'aide sur les écrans de données, ou dans « Mes actions ».

## Documentation à écrire

- **`CONTEXT.md`** : retirer « Cadrage en cours » des entrées Thème et Parcours ; l'entrée Tableau de bord dit qu'il est, sur le web, les onglets « Tâches BABOK » et « Actions suggérées » du Parcours ; ajouter « Hors des thèmes » et « Bulle d'aide » si la relecture le juge utile.
- **ADR-0033** accepté le 11.12.2026 ; l'ADR-0021 reste tel quel, son point 3 étant remplacé par l'ADR-0033.
- **`INSTALL.md`** : rien de nouveau (une migration ordinaire, appliquée au démarrage).
- **`docs/guide-mobile.md`** : rien (le mobile ne change pas).

## Cas limites passés

Chaque règle a été passée à [`docs/agents/cas-limites-du-cadrage.md`](../../docs/agents/cas-limites-du-cadrage.md). Les cas qui s'appliquent sont tranchés ainsi :

| Cas limite | Où c'est tranché |
|---|---|
| Valeur absente | Thème sans élément : « Rien pour l'instant », sans alerte (TH10, TH15, TH22). Approche non choisie : cercle en pointillés (TH34). Thème sans modèle : rien sous Pages (TH8, TH23). Modèle sans tâche : page hors des thèmes (TH7). Réglages de la personne jamais choisis : bulles activées, bloc déplié (TH20, TH32). |
| Valeur par défaut vide | Aucune nouvelle variable de `.env`. |
| Effacement | Dernier élément supprimé : le thème redevient non utilisé (TH10). Modèle désactivé : plus proposé, pages restées (TH6, TH8). Ticket fermé : toujours listé et compté (TH11). |
| Retour en arrière | Bulles réactivées au même endroit (TH32) ; bloc déplié de nouveau (TH20). Approche ou Extension Agile changées : seule l'icône change (TH2, TH34). |
| Remplacement d'une valeur en service | Tâche d'un modèle changée par l'administration : les pages déjà créées ne bougent pas (TH6). Type de ticket ajouté puis désactivé : ses tickets restent hors des thèmes (TH7). |
| Rôles | Tout membre voit (TH27) ; lecteur et initiative archivée sans création (TH28) ; administrateur non membre et initiative sans propriétaire actif inchangés (TH29). Réglages : chacun les siens (décisions de test). |
| Travail en cours | Saisie non enregistrée quand on quitte un écran pour le Parcours ou un thème : l'alerte habituelle (« Modification non enregistrée »). Les chiffres se mettent à jour comme l'arborescence. |
| Procédures existantes | `INSTALL.md` inchangé ; textes qui nomment le tableau de bord remplacés (TH42) ; `CONTEXT.md` à mettre à jour. |
| Information affichée | Le Parcours s'ouvre au choix de l'initiative (TH13) ; les icônes sont sur tous les écrans de l'initiative (TH33) ; la liste au passage existe à la souris, au clavier et au toucher (TH16). |
| Sortie d'un écran | Fil d'Ariane d'un thème vers le Parcours (TH19) ; « Annuler » d'une création laisse sur le thème, l'élément enregistré s'ouvre (TH23) ; un élément ouvert depuis un thème garde son fil, « Précédent » ramène au thème (TH26) ; ancienne adresse du tableau de bord (TH18). |
| Versions client et serveur | Web et API sont livrés ensemble dans la même image. Un APK existant ne lit pas les deux nouveaux réglages et ne voit aucune différence (TH39). |

## Questions tranchées pendant la rédaction (11.12.2026)

1. **Lecteur et partie prenante invitée** (zone floue de la carte) : ils voient tout le Parcours, sans rien créer ; même règle pour une initiative archivée (TH27, TH28).
2. **Apport de l'assistant dans un thème** (zone floue de la carte) : hors périmètre, renvoyé à la carte de l'assistant.
3. **Repli de « Ce qui est attendu de vous »** : un seul choix pour tous les thèmes, gardé pour la personne sur tous ses appareils (TH20).
4. **Bulles des icônes** : jamais coupées par l'interrupteur ; 0,4 s pour elles, 0,7 s pour les bulles d'aide (TH32, TH36).
5. **Ajouter une action depuis un thème** : seulement les tâches du thème (TH23).
6. **Pages dans un thème** : seulement les modèles proposés ; pas de page vierge depuis un thème (TH23).
7. **Anciennes adresses du tableau de bord** : elles mènent à l'onglet correspondant du Parcours (TH18).
8. **« Ouvrir la liste complète »** : la liste de l'arborescence, filtrée sur le type pour un ticket, ouverts et fermés (TH22).

## Interprétations confirmées à la relecture (11.12.2026)

- **TH6** : le thème d'une page suit la tâche qu'elle a reçue à sa création, figée (règle existante des pages), et non la tâche actuelle de son modèle.
- **TH13** : la racine de l'arborescence ouvre toujours la fiche de l'initiative ; seul le choix dans le sélecteur ouvre le Parcours.
- **TH23** : après « Ajouter », l'élément enregistré s'ouvre dans l'écran de données (ADR-0021, point 9) au lieu de rester sur l'écran du thème.
- **TH25** : dans « Hors des thèmes », « Ajouter » crée un Epic ou une page vierge ; les tickets d'un type ajouté par l'administration se créent depuis Tickets (comme dans la maquette).
- **TH42** : les libellés anglais et le remplacement de « tableau de bord » dans les deux textes de l'assistant.

## Tickets

Découpage validé par la responsable le 11.12.2026. Les tickets 08 et 10 sont indépendants ; puis 09 ; puis 11 et 14 ; puis 12, 13 et 15 ; enfin 16.

| Ticket | Règles | Bloqué par |
|---|---|---|
| [08 — Module commun des thèmes](issues/08-module-commun-des-themes.md) | TH1, TH4 à TH8, TH10, TH11, TH42 (nombres) | — |
| [09 — Le Parcours, écran d'accueil de l'initiative](issues/09-parcours-ecran-d-accueil.md) | TH2, TH3, TH9 à TH15, TH17, TH18, TH27, TH29, TH38, TH39 | 08 |
| [10 — Réglages de la personne](issues/10-reglages-de-la-personne.md) | TH20 (repli), TH32 (interrupteur), TH39 | — |
| [11 — L'écran d'un thème et l'écran « Hors des thèmes »](issues/11-ecran-d-un-theme.md) | TH19 à TH22, TH24 à TH26, TH40 | 09, 10 |
| [12 — Créer depuis un thème](issues/12-creer-depuis-un-theme.md) | TH8, TH22, TH23, TH25, TH28 | 11 |
| [13 — Liste au passage sur l'onglet « Thèmes »](issues/13-liste-au-passage.md) | TH16 | 11 |
| [14 — Bulles d'aide de la colonne de gauche](issues/14-bulles-d-aide.md) | TH30 à TH32, TH40 | 08, 09, 10 |
| [15 — Icônes de l'approche d'analyse et de l'Extension Agile](issues/15-icones-approche-et-extension-agile.md) | TH33 à TH37, TH41 | 14 |
| [16 — Glossaire, textes restants et livraison](issues/16-glossaire-textes-et-livraison.md) | TH42 (textes de l'assistant), documentation | 12, 13, 15 |
