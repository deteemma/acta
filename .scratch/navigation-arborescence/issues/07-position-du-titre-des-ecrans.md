# 07: Position du titre des écrans

**What to build:** Dans l'en-tête d'un écran, le titre est à gauche, sous son surtitre, au lieu d'être poussé vers la droite.

**Blocked by:** —

**Status:** done (validé par la responsable fonctionnelle le 21.12.2026, sur acta.localhost)

Règles : [spec](../spec.md) N11 ; [spec des thèmes](../../themes/spec.md) TH19.

## Constat (21.12.2026)

Sur l'écran d'un thème, « Thème 3 » est à gauche et « Recueillir l'information » au milieu ou à droite, selon qu'il y a un bouton ou non. La règle générale des en-têtes (`header`, `web/src/styles.css`) répartit leurs éléments sur toute la largeur. L'en-tête est commun (`ScreenLayout`, `web/src/data-screen.tsx`) : tous les écrans qui ont un surtitre sont touchés.

La correction a été demandée par la responsable fonctionnelle le 21.12.2026, dans un ticket séparé du ticket 18 de l'assistant qui oriente le BA, où le défaut a été remarqué.

## Critères

- [x] Le surtitre est seul sur sa ligne ; le titre est dessous, aligné à gauche.
- [x] Les étiquettes (nature, statut) suivent le titre ; les boutons restent à droite, sur la ligne du titre, et passent dessous s'ils n'y tiennent pas.
- [x] Un écran sans surtitre garde son titre à gauche.
- [x] Validation sur acta.localhost par la responsable fonctionnelle.
