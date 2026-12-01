# 01: Affichage de la version installée

**What to build:** la barre du haut affiche, tout à droite, la Version installée : « version 1.3.0 » pour une image publiée, « version local » pour une image construite sur le poste.

**Status:** done (validé par la responsable fonctionnelle le 01.12.2026)

Règles : ADR-0028 (reprise de l'ADR-0030 de mesuraTemporis), décisions de la responsable fonctionnelle du 01.12.2026.

- [x] Numéro gravé dans l'image à sa construction depuis l'étiquette de publication (CI) ; « local » sinon.
- [x] Barre du haut : dernier élément à droite, petit texte gris non cliquable, sur toutes les tailles d'écran.
- [x] Libellé « version {numéro} » en français et en anglais.
- [x] Absent de l'accueil avant connexion et des pages d'attente et de refus d'une Demande d'accès.
- [x] Application mobile non concernée.
- [x] Image Docker reconstruite pour validation sur acta.localhost.
