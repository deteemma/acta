# 05: « Statut de départ » dans la création rapide

**What to build:** Dans la création rapide du téléphone, le BA choisit le statut de départ de l'action (« À faire » par défaut), avec et sans réseau. Une création en attente garde ce statut, l'affiche dans « Mes actions » et sur sa fiche, et part avec lui au retour du réseau.

**Blocked by:** 03 — File des envois en attente ; 04 — API : statut de départ et refus « action supprimée »

**Status:** ready-for-agent

Règles : [spécification](../spec.md) HL37 (liste des statuts), HL51 ; maquette du [ticket 02](02-maquette-fiche-modifiable.md), situation 9.

- [ ] Champ « Statut de départ » / *"Starting status"*, en puces, entre le titre et la tâche BABOK, avec les statuts d'une action comme sur le web ; « À faire » choisi d'avance.
- [ ] Avec du réseau, la création part avec ce statut.
- [ ] Sans réseau, la création en attente garde le statut ; « Mes actions » et sa fiche l'affichent ; elle part avec lui au retour du réseau.
- [ ] Une création en attente gardée en 1.6.0, sans statut, part « À faire ».
- [ ] « Modification non enregistrée » compte le statut parmi les valeurs de départ du formulaire.
- [ ] Tests unitaires du module des envois en attente pour le statut.
- [ ] Validation dans ACTA dev, en ligne et en mode avion.
- [ ] Validation du ticket 03, reportée ici (décision de la responsable du 06.12.2026) : en mode avion, créer deux actions, voir la feuille « Synchronisation » (« CRÉATION » au-dessus du titre), se déconnecter (avertissement en « envois »), retour du réseau avec un refus (fenêtre « {n} envoi refusé »). ACTA dev (`app-debug.apk`), reconstruite au ticket 03, est à réinstaller avant ; la variante autonome pour le mode avion embarque le code : la reconstruire en fin de ticket 05 (`./gradlew assembleRelease`).
