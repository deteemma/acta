# Maquette de la fiche modifiable sur le téléphone

Type: prototype
Status: open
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

À recueillir auprès de la responsable : variante retenue, textes proposés, et le voisinage du statut « En attente » avec la marque « En attente d'envoi ».
