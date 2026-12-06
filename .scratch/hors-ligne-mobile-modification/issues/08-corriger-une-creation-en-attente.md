# 08: Corriger une création en attente

**What to build:** Avant son envoi, une création en attente se corrige : sa fiche a un bouton « Modifier » qui ouvre « Corriger l'action », le formulaire de la création rapide rempli avec les valeurs saisies. La création corrigée garde sa place dans la file et part avec les nouvelles valeurs.

**Blocked by:** 05 — « Statut de départ » dans la création rapide

**Status:** ready-for-agent

Règles : [spécification](../spec.md) HL50 (remplace le dernier point de HL17) ; maquette du [ticket 02](02-maquette-fiche-modifiable.md), variante B, situation 9.

- [ ] Fiche d'une création en attente : bouton « Modifier » / *"Edit"* dans l'en-tête.
- [ ] « Corriger l'action » / *"Correct the action"* : initiative, titre, « Statut de départ », tâche BABOK, remplis avec les valeurs saisies ; marque « En attente d'envoi » sous le titre ; « Enregistrer ».
- [ ] Initiatives proposées selon HL16 ; l'initiative déjà choisie reste proposée même si elle a quitté le téléphone, avec le code et le nom de la saisie.
- [ ] La création corrigée garde son identifiant et sa place dans la file ; avec du réseau, la file part aussitôt.
- [ ] « Modification non enregistrée » en quittant avec des changements ; une création en attente ne se supprime toujours pas.
- [ ] Tests unitaires du module des envois en attente : correction (identifiant et place gardés, nouvelles valeurs envoyées).
- [ ] Validation dans ACTA dev, en mode avion puis au retour du réseau.
