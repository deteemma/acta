# 01: Carte des tickets du résumé de l'initiative

**What to build:** sur le résumé de l'initiative (web), la carte des tickets montre aussi les tickets fermés, et ouvre la liste sur tous les tickets.

**Status:** done (validé par la responsable fonctionnelle le 27.12.2026 ; version 1.9.2 déployée en production le 27.12.2026)

Origine : essai en production du 27.12.2026. Une initiative dont les deux actions étaient terminées affichait « 0 — Tickets ouverts », sans rien dire des tickets fermés. Maquette du 27.12.2026 : variante B retenue par la responsable fonctionnelle, avec le nombre de tickets ouverts en grand.

## Règles

1. **Contenu de la carte** : en grand, le nombre de tickets ouverts ; dessous, « Tickets » (au lieu de « Tickets ouverts ») ; puis, en petit et en gris, le détail « {n} ouvert(s), {n} fermé(s) ».
2. **Accord** : en français, singulier pour 0 et 1 (« 0 ouvert, 2 fermés », « 5 ouverts, 1 fermé ») ; en anglais, « 0 open, 2 closed ».
3. **Aucun ticket** : « 0 » et « Tickets », sans ligne de détail.
4. **Tickets comptés** : tous les types, Actions et Epics compris. Est fermé un ticket dont le statut est fermé (glossaire, « Statut fermé »).
5. **Clic sur la carte** : la liste Tickets s'ouvre avec le filtre « Ouverts et fermés », tous types confondus, comme une liste ouverte depuis un thème (TH22).
6. **Qui** : tout membre, quel que soit son rôle, initiative archivée comprise.

## Ce qui ne change pas

- L'arborescence : elle ne compte et ne liste que les tickets ouverts (N8), et ouvre la liste sur les tickets ouverts.
- Les autres cartes du résumé : même contenu, même destination. Leurs nombres restent alignés avec celui des tickets.
- Le mobile, l'API et la base.

## Critères d'acceptation

- [x] Deux tickets, tous fermés : « 0 », « Tickets », « 0 ouvert, 2 fermés ».
- [x] Douze tickets, dont cinq ouverts : « 5 », « Tickets », « 5 ouverts, 7 fermés ».
- [x] Aucun ticket : « 0 », « Tickets », sans détail.
- [x] Un ticket fermé ou rouvert met la carte à jour.
- [x] Clic sur la carte : liste sur « Ouverts et fermés » et « Tous les types » ; clic sur la branche Tickets : liste sur les tickets ouverts.
- [x] Textes en français et en anglais.
- [x] Image Docker reconstruite pour validation sur acta.localhost.

## Commentaires

**27.12.2026, réalisation** (branche `resume-carte-tickets`) : texte de la carte dans `shared/src/tickets.ts` (`ticketStateCountsLabel`, testé), carte dans `web/src/initiative-screens.tsx`, glossaire complété (« État d’un ticket »). Vu sur acta.localhost : 12 ouverts et 1 fermé, aucun ticket, clic sur la carte et clic sur la branche. Le cas « tous fermés » et l’anglais sont couverts par les tests seulement. La mise à jour de la carte après fermeture ou réouverture d’un ticket reste à contrôler à la validation.

**27.12.2026** : carte validée par la responsable fonctionnelle sur acta.localhost.
