# Création rapide d'une action hors ligne : règles

Type: grilling
Status: claimed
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
