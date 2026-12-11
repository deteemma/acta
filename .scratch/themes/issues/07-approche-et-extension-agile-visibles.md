# Approche d'analyse et Extension Agile visibles dans l'initiative

Type: prototype
Status: claimed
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
