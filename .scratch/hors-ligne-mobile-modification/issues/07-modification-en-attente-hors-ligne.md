# 07: Modification en attente hors ligne

**What to build:** Sans réseau, ou si l'envoi échoue faute de réseau, la modification d'une action est gardée sur le téléphone : l'action montre les valeurs saisies avec la marque « Modifiée, en attente d'envoi », la feuille « Synchronisation » la liste, et elle part au retour du réseau dans la même file que les créations, dans l'ordre de saisie. Une modification refusée est abandonnée et signalée dans la fenêtre des refus.

**Blocked by:** 03 — File des envois en attente ; 06 — Modifier une action avec du réseau

**Status:** done (validé par la responsable fonctionnelle le 07.12.2026, dans ACTA dev)

Règles : [spécification](../spec.md) HL41 à HL49, HL52 à HL54 ; [ADR-0032](../../../docs/adr/0032-modifications-hors-ligne-dans-la-file-des-envois.md) ; maquette du [ticket 02](02-maquette-fiche-modifiable.md), situations 1, 3, 8, 10 à 14.

- [x] Sans réseau, ou échec faute de réseau (pas de réponse, 401, serveur indisponible, erreur interne) : modification gardée, message « Modification enregistrée sur le téléphone ; elle sera envoyée au retour du réseau. » (HL41).
- [x] Une modification en attente au plus par action : champs changés depuis la dernière synchronisation, avec leur dernière valeur ; une nouvelle saisie s'y fond ; si plus rien ne diffère de la copie, elle disparaît (HL42, HL43).
- [x] « Mes actions » et la fiche montrent les valeurs en attente par-dessus la copie, filtres et tri compris ; référence devant le titre, marque « Modifiée, en attente d'envoi » à côté du statut (HL44).
- [x] File mixte : créations et modifications partent une par une dans l'ordre de saisie, une modification à la place de sa première saisie ; le refus de l'un n'arrête pas les suivants ; la copie n'est remplacée qu'après (HL46).
- [x] Avec du réseau, sur une action qui porte encore une modification en attente : fusion, puis la file part (HL45).
- [x] Refus : modification abandonnée, raison selon la table de HL47 (deux nouvelles raisons : « action supprimée », rôle passé à lecteur pour une modification) ; ligne « {référence} « {titre} » · {initiative} » dans la fenêtre des refus, mêlée aux créations (HL53).
- [x] Feuille « Synchronisation » : lignes « Modification » / *"Change"* avec référence et titre, dans l'ordre de la file (HL52) ; pastille et avertissements comptent les modifications (HL52, HL54).
- [x] Les modifications en attente survivent à la relance et sont effacées comme les créations à la déconnexion et quand un autre utilisateur se connecte (HL54, HL55).
- [x] Tests unitaires du module des envois en attente : fusion, disparition, place dans la file, ordre mixte, chaque raison de refus, échec qui n'est pas un refus, valeurs montrées dans « Mes actions », nombre d'envois.
- [x] Validation dans ACTA dev, en mode avion puis au retour du réseau : modification, création, refus mêlés (situations 10 à 14 de la maquette).

**Décisions de la responsable (07.12.2026)**, à la validation :

1. Avec du réseau, sur une action qui porte déjà une modification en attente (HL45) : fusion, la file part, puis « Modifications enregistrées. » si la modification est partie, la fenêtre des refus si elle est refusée, « Modification enregistrée sur le téléphone… » si elle reste en attente.
2. Avec du réseau, la modification d'une action sans modification en attente part aussitôt (HL40), même si des envois plus anciens attendent encore dans la file (serveur indisponible) : accepté.
3. Limite connue, acceptée : après l'envoi d'une modification, si le remplacement de la copie échoue, une saisie qui remet une valeur à son état d'avant l'envoi est comparée à l'ancienne copie et ne part pas ; le remplacement suivant de la copie remet le téléphone d'accord avec le serveur.
