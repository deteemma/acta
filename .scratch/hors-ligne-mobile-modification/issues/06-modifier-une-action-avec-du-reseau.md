# 06: Modifier une action avec du réseau

**What to build:** Sur le téléphone, avec du réseau, le BA propriétaire ou contributeur appuie sur « Modifier » dans la fiche d'une de ses actions, change le titre, le statut, l'échéance ou la description, et enregistre : la modification part aussitôt. Un refus s'affiche dans le formulaire. Un lecteur voit la fiche en lecture seule, avec une note.

**Blocked by:** 04 — API : statut de départ et refus « action supprimée »

**Status:** done (validé par la responsable fonctionnelle le 07.12.2026, dans ACTA dev, en ligne ; « Abandonner » après ✕ ou retour revient à la fiche, sur sa décision)

Règles : [spécification](../spec.md) HL36 à HL40, HL47 (textes) ; maquette du [ticket 02](02-maquette-fiche-modifiable.md), variante B, situations 2, 4 à 7.

- [x] Bouton « Modifier » / *"Edit"* dans l'en-tête de la fiche, seulement si mon dernier rôle connu est propriétaire ou contributeur et si l'initiative n'est pas archivée (HL39).
- [x] Lecteur : pas de bouton, note « Vous êtes lecteur de cette initiative : cette action se consulte seulement. » ; initiative archivée : ni bouton ni note.
- [x] Formulaire : titre, statut (puces, statuts d'une action comme sur le web, le statut actuel compris), échéance, description en texte brut ; « Annuler » et « Enregistrer » ; mêmes limites et même texte d'erreur que la création rapide (HL36, HL37).
- [x] Échéance : puces « Sans échéance » et la date (« Choisir une date » s'il n'y en a pas) ; un appui ouvre le calendrier d'Android. Le module natif du calendrier impose de reconstruire et réinstaller ACTA dev (`mobile/AGENTS.md`).
- [x] « Enregistrer » grisé tant que rien ne diffère ; « Annuler », ✕ ou retour avec des changements ouvrent « Modification non enregistrée » (HL38).
- [x] Seuls les champs changés partent. Réussite : « Modifications enregistrées. », retour à la fiche, puis la copie est remplacée (HL40).
- [x] Refus : la raison s'affiche dans le formulaire au-dessus des boutons, avec les cinq textes de HL47 (dont « Cette action a été supprimée. » sur le code du ticket 04) ; les valeurs saisies restent.
- [x] Échec faute de réseau : laissé au ticket 07 ; ici, un message d'erreur suffit et rien n'est gardé.
- [x] Textes en français et en anglais, tels que fixés au ticket 02.
- [x] Validation dans ACTA dev, en ligne : propriétaire, contributeur, lecteur, refus (rôle passé à lecteur depuis le web, action supprimée depuis le web).
