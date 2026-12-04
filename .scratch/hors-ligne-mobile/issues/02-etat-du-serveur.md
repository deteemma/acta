# État du serveur de production pour PowerSync

Type: task
Status: wontfix
Label: wayfinder:task
Blocked by: 08

Utile seulement si [PowerSync ou copie locale simple pour le premier lot](08-powersync-ou-copie-locale.md) retient PowerSync ; sinon, le ticket sort du périmètre.

## Question

Constater, en lecture seule et sans rien modifier, ce que le serveur de production (voir la mémoire « Serveur de production ») offre déjà pour PowerSync :

- `wal_level` et réglages de réplication de l'instance PostgreSQL du socle ; existence du compte `acta_powersync` et d'une publication ;
- profils Compose actifs pour ACTA, et présence éventuelle du service `powersync` ;
- mémoire et processeur disponibles après Hermes, Ollama et l'assistant ;
- ce que fait l'option `--hors-ligne` de `ajouter-application.sh` côté socle, et si elle a été passée pour ACTA ;
- l'adresse publique par laquelle le téléphone joindrait PowerSync (proxy, nom de domaine).

Consigner les faits dans la réponse. Toute modification du serveur reste à décider dans un autre ticket.

## Réponse

Ticket hors périmètre depuis le 04.12.2026 : [PowerSync ou copie locale simple pour le premier lot](08-powersync-ou-copie-locale.md) a retenu la copie locale, qui ne change rien au serveur.
