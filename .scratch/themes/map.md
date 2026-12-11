# Carte : simplifier l'initiative par thèmes

Label: wayfinder:map

## Destination

Une `spec.md` du parcours par thèmes sur le web, validée par la responsable fonctionnelle et prête à découper en tickets de réalisation. Elle est accompagnée d'un nouvel ADR qui remplace le point 3 de l'ADR-0021 (le Tableau de bord devient des onglets du Parcours ; décision de la maquette).

## Notes

- **Domaine** : l'écran d'une initiative sur le web (arborescence, tableau de bord, actions suggérées, référentiel BABOK). Glossaire : `CONTEXT.md`, sections « Parcours de l'initiative » (Thème, Parcours), « Référentiel BABOK » et « Suivi du travail ».
- **Skills à consulter** : `grilling` et `domain-modeling` pour chaque ticket d'échange ; `prototype` pour la maquette.
- **Intention de la responsable (10.12.2026)** : un utilisateur a du mal à comprendre comment fonctionne ACTA. En choisissant un **thème**, il doit comprendre ce qu'on attend de lui. Un thème est une étape d'un parcours fondé sur les tâches BABOK ; le BABOK n'étant pas linéaire, on peut revenir à un thème.
- **Utilisateurs visés** : le BA qui connaît mal le BABOK et ne sait pas par où commencer, et le BA expérimenté gêné par le nombre d'écrans.
- **Cadre fixé au démarrage (10.12.2026)** :
  - le web seulement ; le mobile garde sa navigation ;
  - remplacer l'arborescence ou s'y ajouter se tranche sur une maquette (tranché : les thèmes s'y ajoutent) ;
  - l'assistant qui questionne le BA pour faire ressortir des éléments pertinents relève de la carte de l'assistant (à tracer), pas de celle-ci.
- **Cadre technique** : ADR-0021 (navigation par arborescence), ADR-0013 (multilingue : tout texte en français et en anglais), ADR-0012 (référentiel BABOK). Un ADR accepté ne se modifie pas : on en propose un nouveau.
- **Règles de CLAUDE.md** : ne jamais inventer de règle de gestion ; vouvoiement dans tous les textes.

## Décisions prises

<!-- une ligne par ticket résolu : [titre](lien) : résumé -->

- [Liste des thèmes et leur contenu](issues/01-liste-des-themes.md) : huit thèmes livrés avec ACTA, dans un ordre conseillé et jamais verrouillé ; chaque tâche BABOK dans un seul thème, objets visibles depuis plusieurs, modèles de page proposés sans obligation.
- [Avancement d'un thème](issues/02-avancement-d-un-theme.md) : aucun état et rien à déclarer ; ACTA constate qu'un thème est utilisé ou non d'après son contenu et affiche un nombre par sorte d'élément, sans pourcentage ; vaut aussi pour les initiatives existantes.
- [Parcours unique ou adapté](issues/03-parcours-unique-ou-adapte.md) : un seul parcours pour toutes les initiatives, quelles que soient l'approche d'analyse et l'Extension Agile ; un seul texte d'explication par thème ; l'Extension Agile n'ajoute rien au Parcours.
- [Maquette : place des thèmes dans l'écran](issues/04-maquette-place-des-themes.md) : variante B, le Parcours en écran d'accueil et l'arborescence à côté ; le tableau de bord devient deux onglets du Parcours (nouvel ADR à proposer sur le point 3 de l'ADR-0021) ; bulles d'aide sur la colonne de gauche, désactivables par personne.
- [Textes d'explication des thèmes](issues/06-textes-d-explication.md) : textes des neuf blocs et des bulles validés en français et en anglais ([textes](assets/06-textes-des-themes.md)) ; deux ou trois phrases au vouvoiement, langage simple avec le terme du BABOK entre parenthèses, une phrase sur l'approche adaptative dans les thèmes 3, 5, 6 et 8.
- [Approche d'analyse et Extension Agile visibles dans l'initiative](issues/07-approche-et-extension-agile-visibles.md) : deux icônes dans la colonne de gauche, sous le choix de l'initiative, sur tous ses écrans ; icône seule, en pointillés si l'approche n'est pas choisie ou l'Extension désactivée ; bulle validée en français et en anglais ; un clic ouvre la fiche de l'initiative. Trois points de détail laissés à la spécification.
- [Rédiger la spécification](issues/05-rediger-la-specification.md) : [spécification](spec.md) TH1 à TH42 et [ADR-0033](../../docs/adr/0033-parcours-ecran-d-accueil-de-l-initiative.md) validés le 11.12.2026 ; lecteur et partie prenante invitée voient tout sans créer, assistant dans un thème hors périmètre. **Destination atteinte** ; découpage en tickets de réalisation 08 à 16 validé le 11.12.2026 (voir la section « Tickets » de la spécification).

## Zones floues

Aucune (11.12.2026) : le lecteur et la partie prenante invitée sont tranchés dans la spécification (TH27, TH28) ; l'apport de l'assistant dans un thème est hors périmètre.

## Hors périmètre

- **Le mobile** : il garde sa navigation (décision du 10.12.2026).
- **L'avis d'orientation automatique et partagé, et le questionnement du BA par l'assistant** : carte distincte de l'assistant, à tracer lors d'une prochaine séance `/wayfinder` (décision du 10.12.2026).
- **L'apport de l'assistant dans un thème** (éléments pertinents proposés au BA) : même carte de l'assistant ; le Parcours garde seulement le bouton « Demander à l'assistant » et le dernier avis (décision du 11.12.2026, ticket [Rédiger la spécification](issues/05-rediger-la-specification.md)).
