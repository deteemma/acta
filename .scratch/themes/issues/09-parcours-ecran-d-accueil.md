# 09: Le Parcours, écran d'accueil de l'initiative

**What to build:** Sur le web, choisir une initiative ouvre son Parcours. Une entrée « Parcours » se trouve au-dessus de l'arborescence. Le Parcours a trois onglets : « Thèmes » montre les huit thèmes reliés par un fil, avec leurs nombres, utilisés ou non, puis « Hors des thèmes » ; « Tâches BABOK » et « Actions suggérées » reprennent le tableau de bord, qui quitte l'arborescence. Les anciennes adresses du tableau de bord mènent au bon onglet. Choisir un thème ouvre une page provisoire du thème (son écran arrive au ticket 11).

**Blocked by:** 08 — Module commun des thèmes

**Status:** done (validé par la responsable fonctionnelle le 11.12.2026)

Règles : [spécification](../spec.md) TH2, TH3, TH9 à TH15, TH17, TH18, TH27, TH29, TH38, TH39 ; [ADR-0033](../../../docs/adr/0033-parcours-ecran-d-accueil-de-l-initiative.md). Aspect : maquette du [ticket 04](04-maquette-place-des-themes.md), variante B (branche `prototype/themes`).

- [x] Choisir une initiative dans le sélecteur ouvre le Parcours, onglet « Thèmes » ; la racine de l'arborescence ouvre toujours la fiche de l'initiative (TH13).
- [x] Entrée « Parcours » / *"Journey"* au-dessus de l'arborescence, hors de celle-ci, mise en évidence quand le Parcours est affiché (TH13). Les icônes du ticket 15 viendront au-dessus d'elle.
- [x] Onglets « Thèmes », « Tâches BABOK », « Actions suggérées », chacun avec son adresse ; adresse de chaque thème et de « Hors des thèmes » (TH14).
- [x] Onglet « Thèmes » : huit thèmes dans l'ordre, reliés par un fil, numéro plein ou au trait, nom, nombres ou « Rien pour l'instant », sans alerte, sans pourcentage ni total (TH12, TH15).
- [x] Sous les thèmes, « Hors des thèmes » avec ses nombres et un lien vers son adresse (TH15).
- [x] Onglets « Tâches BABOK » et « Actions suggérées » : contenu actuel inchangé ; « Demander à l'assistant » dans l'en-tête, dernier avis à côté des actions suggérées, absents sans assistant installé (TH17).
- [x] Le nœud « Tableau de bord » quitte l'arborescence ; ses anciennes adresses ouvrent l'onglet correspondant du Parcours (TH18). Tests des adresses.
- [x] Tout membre voit le Parcours, lecteur et initiative archivée compris ; rien ne change pour l'administrateur non membre (TH27, TH29).
- [x] Les nombres se mettent à jour comme l'arborescence (après une création ou une modification faite par soi).
- [x] Textes en français et en anglais (TH42).
- [x] Validation à la main sur acta.localhost : ISSUE14 et une initiative neuve, propriétaire et lecteur, anciennes adresses du tableau de bord.

## Commentaires

- 11.12.2026 — Tranché par la responsable fonctionnelle : « Demander à l'assistant » reste dans l'en-tête du Parcours, sur ses trois onglets, « Thèmes » compris.
