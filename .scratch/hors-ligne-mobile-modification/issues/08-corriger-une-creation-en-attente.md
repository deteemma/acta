# 08: Corriger une création en attente

**What to build:** Avant son envoi, une création en attente se corrige : sa fiche a un bouton « Modifier » qui ouvre « Corriger l'action », le formulaire de la création rapide rempli avec les valeurs saisies. La création corrigée garde sa place dans la file et part avec les nouvelles valeurs.

**Blocked by:** 05 — « Statut de départ » dans la création rapide

**Status:** done (validé par la responsable fonctionnelle le 07.12.2026, dans ACTA dev)

Règles : [spécification](../spec.md) HL50 (remplace le dernier point de HL17) ; maquette du [ticket 02](02-maquette-fiche-modifiable.md), variante B, situation 9.

- [x] Fiche d'une création en attente : bouton « Modifier » / *"Edit"* dans l'en-tête.
- [x] « Corriger l'action » / *"Correct the action"* : initiative, titre, « Statut de départ », tâche BABOK, remplis avec les valeurs saisies ; marque « En attente d'envoi » sous le titre ; « Enregistrer ».
- [x] Initiatives proposées selon HL16 ; l'initiative déjà choisie reste proposée même si elle a quitté le téléphone, avec le code et le nom de la saisie.
- [x] La création corrigée garde son identifiant et sa place dans la file ; avec du réseau, la file part aussitôt.
- [x] « Modification non enregistrée » en quittant avec des changements ; une création en attente ne se supprime toujours pas.
- [x] Tests unitaires du module des envois en attente : correction (identifiant et place gardés, nouvelles valeurs envoyées).
- [x] Validation dans ACTA dev, en mode avion puis au retour du réseau.

**Décision de la responsable (07.12.2026)**, pendant la réalisation : si la création part (ou est refusée) pendant que « Corriger l'action » est ouvert, « Enregistrer » ne corrige rien et affiche sous les champs « Cette action a déjà été envoyée : fermez ce formulaire et modifiez-la depuis sa fiche. » / *"This action has already been sent: close this form and edit it from its sheet."* Si elle est en train de partir au moment d'« Enregistrer », la réponse du serveur est attendue d'abord.

**Limite connue, acceptée par la responsable (07.12.2026)** : si le premier envoi d'une création est arrivé au serveur mais que sa réponse s'est perdue (HL18), la création reste en attente ; corrigée ensuite, elle repart, le serveur la reconnaît comme déjà reçue et garde les valeurs du premier envoi, sans avertissement. Le remplacement suivant de la copie montre l'action telle que le serveur l'a gardée.

**Choix de réalisation, d'après la maquette (situation 9)** : ✕ ramène à la fiche de la création ; « Enregistrer » ramène à « Mes actions », sans message ; aucune tâche n'est suggérée pendant la correction (la tâche est déjà choisie) ; le titre n'ouvre pas le clavier d'emblée ; le statut saisi reste proposé même s'il a été désactivé depuis, comme en HL37.
