# Création rapide d'une action hors ligne : règles

Type: grilling
Status: resolved
Label: wayfinder:grilling
Blocked by: 01, 08

## Question

La création rapide hors ligne est décidée (voir la [carte](../map.md)). Le mécanisme est fixé par [PowerSync ou copie locale simple pour le premier lot](08-powersync-ou-copie-locale.md) et l'ADR-0030 : la création attend sur le téléphone et part par l'API au retour du réseau. Il reste à fixer ses règles avec la responsable :

- **Création envoyée deux fois** : une création remontée après une réponse perdue ne doit être ni doublée ni annoncée comme refusée. Aujourd'hui, l'API génère l'identifiant de l'action et ne reconnaît pas un second envoi. De même, un 401 (jeton expiré) ne doit pas être traité comme un refus.

- **Initiatives proposées** : hors ligne, le téléphone doit savoir dans quelles initiatives je peux créer une action (mon rôle). Que se passe-t-il si mon rôle a changé sans que le téléphone le sache ?
- **Tâches suggérées** : la suggestion dépend de l'existence d'actions dans l'initiative, alors que le téléphone ne porte que mes actions. Quelle donnée faut-il recopier, ou quelle règle appliquer hors ligne ?
- **Avant la remontée** : comment l'action créée apparaît-elle dans « Mes actions » et dans sa fiche, sans référence `<CODE>-AC-nnn` ? Puis-je créer plusieurs actions de suite ?
- **Refus** : une raison de refus possible (rôle perdu, initiative archivée ou supprimée, titre invalide). Quels textes ? Le titre saisi est-il perdu ou proposé à nouveau ?
- **Responsable et auteur** : je suis le responsable de l'action créée, comme en ligne ? Quelles dates de création et de mise à jour (heure du téléphone ou du serveur) ?
- **Alertes** : une action créée hors ligne avec une échéance dépassée déclenche-t-elle une alerte, et à quel moment ?

## Réponse

Décidé avec la responsable fonctionnelle le 04.12.2026 (toutes les recommandations acceptées). Terme ajouté au glossaire : **Création en attente** (`pending_creation`).

1. **Création envoyée deux fois** : le téléphone donne lui-même l'identifiant de l'action. Un second envoi de la même création est reconnu par le serveur, qui renvoie l'action déjà créée : ni doublon, ni refus. Un 401 (connexion expirée) n'est pas un refus : la création reste en attente jusqu'à la reconnexion (règles dans [Garder la connexion sans réseau](10-connexion-sans-reseau.md)).
2. **Mise en attente** : même formulaire. Avec du réseau, la création part aussitôt, comme aujourd'hui, et un refus s'affiche dans le formulaire. Sans réseau, ou si l'envoi échoue faute de réseau, l'action est gardée sur le téléphone avec le message « Action enregistrée sur le téléphone ; elle sera envoyée au retour du réseau. » / *"Action saved on the phone; it will be sent when the network is back."*
3. **Initiatives proposées hors ligne** : celles de la copie locale, non archivées, où mon dernier rôle connu est propriétaire ou contributeur (`canCreateActionIn`, règle inchangée). Un rôle changé à l'insu du téléphone se traduit par un refus au retour du réseau (point 8).
4. **Tâche suggérée hors ligne** : aucune. La suggestion 3.1 (initiative sans action) n'est faite qu'en ligne, et hors ligne je choisis la tâche dans le BABOK. L'API ne change pas pour cela.
5. **Avant l'envoi** : l'action figure tout de suite dans « Mes actions », à sa place habituelle, avec la marque « En attente d'envoi » / *"Waiting to be sent"* au lieu de la référence. Sa fiche s'ouvre et montre ce qui a été saisi : initiative, titre, tâche, statut de départ, moi comme responsable. Je peux créer plusieurs actions de suite.
6. **Abandon** : une création en attente ne se supprime ni ne se modifie sur le téléphone dans le premier lot. Une fois remontée, elle se corrige ou s'annule sur le web, comme toute action.
7. **Ordre et échecs techniques** : au retour du réseau, les créations partent une par une, dans l'ordre de saisie. Le refus de l'une n'arrête pas les suivantes. Un serveur indisponible ou une erreur interne n'est pas un refus : la création reste en attente et repart au prochain retour du réseau ou au prochain rafraîchissement.
8. **Refus** : trois raisons distinguées, et un texte générique pour toute autre :
   - plus le droit (accès retiré ou rôle passé à lecteur) : « Vous n'avez plus le droit de créer une action dans l'initiative {initiative}. » / *"You can no longer create actions in initiative {initiative}."*
   - initiative archivée : « L'initiative {initiative} a été archivée. » / *"Initiative {initiative} has been archived."*
   - initiative supprimée : « L'initiative {initiative} n'existe plus. » / *"Initiative {initiative} no longer exists."*
   - autre refus (titre ou tâche invalide, en principe impossible) : « Le serveur a refusé cette action. » / *"The server refused this action."*

   L'avis de refus rappelle le titre saisi et l'initiative, pour que je puisse recréer l'action. Rien n'est proposé à nouveau automatiquement, et l'action refusée quitte le téléphone. La présentation se décide sur la [maquette](06-maquette-etat-hors-ligne.md).
9. **Responsable, auteur, dates** : je suis responsable et auteur, comme en ligne. Les dates de création et de mise à jour sont celles de la réception par le serveur.
10. **Alertes** : rien à décider. La création rapide ne saisit pas d'échéance et j'en suis le responsable : une action créée hors ligne ne déclenche ni « échéance dépassée » ni « attribuée par un autre membre ».

Conséquences pour l'API : accepter un identifiant donné par le téléphone et reconnaître un second envoi, comme l'ADR-0030 le demande déjà. Distinguer les trois raisons de refus dans la réponse, si ce n'est pas déjà le cas.
