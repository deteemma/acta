# 03: File des envois en attente (préparation)

**What to build:** Préparation du second lot. Les créations en attente deviennent la première sorte d'**envois en attente** : une seule file, gardée sur le téléphone, que les tickets suivants étendront aux modifications (ADR-0032). À l'usage, rien ne change hors les textes, qui parlent désormais d'« envois ». Un téléphone en 1.6.0 qui garde des créations en attente les retrouve après la mise à jour.

**Blocked by:** None (can start immediately)

**Status:** done (validé par la responsable fonctionnelle le 06.12.2026, avec le ticket 05)

Règles : [spécification](../spec.md) HL46, HL52 à HL55 ; [ADR-0032](../../../docs/adr/0032-modifications-hors-ligne-dans-la-file-des-envois.md) ; maquette du [ticket 02](02-maquette-fiche-modifiable.md), variante B (branche `prototype/maquette-fiche-modifiable`).

- [x] Au début du ticket, ACTA dev est reconstruite et réinstallée par-dessus, avant toute validation (décision de la responsable du 06.12.2026 : module natif ajouté au premier lot, `mobile/android/` venu de l'APK ; voir `mobile/AGENTS.md`).
- [x] Le module commun des créations en attente devient celui des envois en attente : une file ordonnée (pour l'instant de créations seulement) et les refus non lus. Les fonctions restent pures et testées.
- [x] Le fichier des créations en attente gardé par la version 1.6.0 se relit sans perte ; un fichier illisible reste traité comme aujourd'hui (HL55). Test unitaire avec un fichier de la 1.6.0.
- [x] Feuille « Synchronisation » : chaque ligne porte « Création » / *"Creation"* en petites capitales au-dessus du titre, puis l'initiative (HL52).
- [x] Fenêtre des refus : « {n} envoi refusé » / *"{n} item refused"*, chaque ligne « « {titre} » · {initiative} » puis la raison (HL20, inchangée), et « Retour du réseau : {n} envoi effectué. » / *"Back online: {n} item sent."* (HL53).
- [x] Avertissements de déconnexion, d'autre utilisateur et de session expirée avec le mot « envois », textes de HL54, pluriels accordés (« envoi » masculin : « Se déconnecter et le perdre »).
- [x] Textes en français et en anglais, tels que fixés au ticket 02.
- [x] Validation dans ACTA dev, en mode avion : créer deux actions, voir la feuille, se déconnecter (avertissement), retour du réseau avec un refus (fenêtre).

**Validation reportée au ticket 05** (décision de la responsable du 06.12.2026) : le code est commité (c88c038, 14fdeb5), la validation sur le téléphone se fera avec celle du ticket 05. ACTA dev a été reconstruite le 06.12.2026 (`app-debug.apk` et variante autonome `app-release.apk`, sans réseau), pas encore réinstallée.
