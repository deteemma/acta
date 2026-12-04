# 13: Copie locale et consultation hors ligne

**What to build:** Le téléphone garde une copie locale de mes actions, de leur fiche, de la liste des initiatives, du BABOK et des types de tickets. Sans réseau, on consulte « Mes actions », la fiche d'une action et la liste des initiatives à partir de cette copie. Les fonctions disponibles en ligne seulement restent visibles, mais grisées.

**Blocked by:** 11 — Retrait de l'ébauche PowerSync ; 19 — Development build Android

**Status:** ready-for-agent

Règles : [spécification](../spec.md) HL1 à HL7, HL11 (effacement du contenu), HL24, HL27 (copie vide) ; [ADR-0030](../../../docs/adr/0030-hors-ligne-mobile-par-copie-locale.md) ; maquette du [ticket 06](06-maquette-etat-hors-ligne.md).

- [ ] Stockage avec un module inclus dans Expo Go (SDK 58), sans module natif en plus (ADR-0030, décision 6). Lire `mobile/AGENTS.md` et la documentation Expo de la version installée.
- [ ] Contenu de la copie (HL2, HL3) :
  - mes actions des initiatives non archivées, tous statuts, avec leur fiche ;
  - la liste des initiatives, les archivées avec leur code, leur nom et la marque « Archivée », mais sans leurs actions ;
  - le BABOK et les types de tickets.
- [ ] Remplacement en entier à l'ouverture si le réseau est là, au retour du réseau, en tirant l'écran, et après chaque création réussie. Pas de rafraîchissement périodique (HL4). Ce qui manque à la nouvelle réponse quitte le téléphone (HL5).
- [ ] Un rafraîchissement qui échoue laisse la copie intacte.
- [ ] Date de la dernière synchronisation enregistrée, pour la feuille « Synchronisation » du ticket 16 (HL6).
- [ ] Sans réseau, « Mes actions », sa fiche et la liste des initiatives s'affichent depuis la copie, filtres de statut et d'initiative compris.
- [ ] Hors ligne, deux fonctions restent visibles mais grisées, avec leur phrase en français et en anglais (HL24) :
  - le formulaire de création d'une initiative ;
  - le filtre sur une initiative archivée.
- [ ] Connecté avec une copie vide et sans réseau : « Rien sur ce téléphone pour l'instant » et « Vos actions et vos initiatives se chargeront au retour du réseau. » (HL27).
- [ ] La déconnexion efface toute la copie (HL11). L'avertissement de déconnexion viendra au ticket 16.
- [ ] Validation dans l'application de développement (HL34), en mode avion : ouverture, consultation, puis retour du réseau et rafraîchissement.
