# Maquette de la fiche modifiable sur le téléphone

Type: prototype
Status: resolved
Label: wayfinder:prototype
Blocked by: 01

## Question

Comment se présente la modification d'une action sur le téléphone ? Réaliser une maquette jetable sur une branche `prototype/`, à partir de la variante B du premier lot (branche `prototype/maquette-etat-hors-ligne`), et la soumettre à la responsable :

- fiche d'une action modifiable : statut (cinq), échéance (choix de la date, effacement), titre, description ; enregistrement ;
- fiche en lecture seule pour un lecteur ;
- alerte « Modification non enregistrée » en quittant la fiche ;
- refus en ligne affiché dans le formulaire ;
- marque « Modifiée, en attente d'envoi » dans « Mes actions » et sur la fiche ;
- correction d'une création en attente avec le formulaire de la création rapide ;
- pastille et feuille « Synchronisation » avec des envois en attente des deux sortes ;
- fenêtre « {n} envoi refusé » mêlant une création et une modification refusées ;
- avertissements de déconnexion, d'autre utilisateur et de session expirée avec le mot « envois ».

Textes fixés en français et en anglais ; règles dans [Modifier une action hors ligne : règles](01-regles-de-modification.md).

## Maquette

Branche `prototype/maquette-fiche-modifiable`, fichier `mobile/prototype-fiche-modifiable.html` (à ouvrir d'un double-clic, après `git switch prototype/maquette-fiche-modifiable`). Trois variantes de la fiche, sur quatorze situations, en français et en anglais :

- **A — Fiche-formulaire** : la fiche s'ouvre directement en formulaire, « Enregistrer » en bas de l'écran ;
- **B — Consulter, puis « Modifier »** : la fiche reste en consultation ; un bouton « Modifier » la passe en formulaire (quatre champs, « Annuler », « Enregistrer ») ;
- **C — Champ par champ** : un crayon sur chaque champ modifiable ouvre une petite feuille pour ce seul champ.

Pastille, feuille « Synchronisation » et fenêtre des refus : variante B du premier lot, communes aux trois.

## Réponse

Décidé avec la responsable fonctionnelle le 06.12.2026 : **variante B, « Consulter, puis « Modifier » »**, et textes de la maquette validés.

- La fiche reste en consultation ; le bouton « Modifier » / *"Edit"* de l'en-tête la passe en formulaire : titre, statut (cinq puces), échéance, description ; « Annuler » et « Enregistrer ».
- Échéance : deux puces, « Sans échéance » et la date (« Choisir une date » / *"Pick a date"* s'il n'y en a pas) ; la date se choisit dans le calendrier d'Android.
- Lecteur : pas de bouton « Modifier », et la note « Vous êtes lecteur de cette initiative : cette action se consulte seulement. » / *"You are a reader of this initiative: this action is view-only."*
- Refus en ligne : la raison, avec les textes du point 10 du ticket 01, au-dessus des boutons ; les valeurs saisies restent.
- Marque « Modifiée, en attente d'envoi » à côté du statut, la référence restant devant le titre, dans « Mes actions » et sur la fiche.
- Création en attente : même bouton « Modifier » sur sa fiche, qui ouvre « Corriger l'action » / *"Correct the action"* : initiative, titre, « Statut de départ » / *"Starting status"*, tâche BABOK ; « Enregistrer ».
- Modification gardée hors ligne : « Modification enregistrée sur le téléphone ; elle sera envoyée au retour du réseau. » / *"Change saved on the phone; it will be sent when the network is back."*
- Feuille « Synchronisation » : une ligne par envoi, « Modification » / *"Change"* ou « Création » / *"Creation"* au-dessus de la référence et du titre.
- Textes avec « envois » (masculin) : « Retour du réseau : {n} envoi effectué. » / *"Back online: {n} item sent."* ; « {n} envois sont encore en attente. Si vous vous déconnectez maintenant, ils seront perdus. » et « Se déconnecter et le perdre / les perdre » ; « {n} envois sont en attente : ils partiront après votre reconnexion. » ; « Ce téléphone garde {n} envois en attente d'un autre utilisateur. Si vous continuez, ils seront effacés définitivement. » Les textes anglais sont ceux de la maquette.

Maquette complète : branche `prototype/maquette-fiche-modifiable`, fichier `mobile/prototype-fiche-modifiable.html`.

Le statut « En attente » et la marque « Modifiée, en attente d'envoi » (ou « En attente d'envoi ») peuvent se côtoyer sur la même ligne : gardé tel quel, sur décision de la responsable du 06.12.2026.
