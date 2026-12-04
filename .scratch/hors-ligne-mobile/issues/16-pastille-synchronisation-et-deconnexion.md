# 16: Pastille, feuille « Synchronisation » et déconnexion

**What to build:** L'utilisateur voit son état hors ligne. Une pastille dans l'en-tête apparaît dès qu'il y a quelque chose à signaler et ouvre la feuille « Synchronisation ». Une déconnexion avec des créations en attente demande une confirmation.

**Blocked by:** 15 — Créations en attente

**Status:** ready-for-agent

Règles : [spécification](../spec.md) HL22, HL25 ; maquette du [ticket 06](06-maquette-etat-hors-ligne.md), variante B (branche `prototype/maquette-etat-hors-ligne`).

- [ ] Pastille à gauche de la langue (HL22) :
  - hors ligne : nuage barré et « Hors ligne » ;
  - en ligne, avec des créations en attente ou un refus non lu : nuage et « En ligne » ;
  - compteur : créations en attente plus refus non lus ;
  - en ligne, sans rien à signaler : pas de pastille.
- [ ] Feuille « Synchronisation » :
  - l'état ;
  - « Dernière synchronisation : … » ;
  - la liste des créations en attente, ou « Tout est envoyé. » ;
  - la partie « Application », avec « version x » (« version local » dans l'application de développement), où la nouvelle version s'ajoutera au ticket 17 ;
  - le bouton « Fermer ».
- [ ] Un refus reste non lu jusqu'à « Compris » dans sa fenêtre (ticket 15). Ouvrir la feuille ne change rien, comme dans la maquette.
- [ ] Déconnexion avec des créations en attente : « Se déconnecter ? », avec leur nombre, et les boutons « Annuler » et « Se déconnecter et les perdre ». Sans création en attente, pas de confirmation (HL25).
- [ ] Textes en français et en anglais, tels que fixés au ticket 06, pluriels accordés.
- [ ] Validation dans l'application de développement (HL34), en ligne et en mode avion, en suivant les situations de la maquette.
