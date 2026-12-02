# ADR-0029 — Réglages d'installation modifiables par l'administrateur

- **Statut** : accepté (validé par la responsable fonctionnelle le 02.12.2026)
- **Date** : 2026-12-02
- **Complète** : ADR-0027 (sans le modifier)

## Contexte

La responsable fonctionnelle souhaite qu'un administrateur puisse modifier le
fichier `.env` depuis l'Administration d'ACTA, et que chaque modification soit
tracée.

Le `.env` regroupe trois sortes de valeurs :

1. **Les connexions au socle et à Docker** : `DATABASE_URL`,
   `MIGRATIONS_DATABASE_URL`, `OIDC_*`, `PUBLIC_URL`, `APP_NAME`, `IMAGE`,
   `VERSION`, `COMPOSE_PROFILES`, `POWERSYNC_*`, `OLLAMA_URL`, les limites
   mémoire et `ASSISTANT_TMPFS_SIZE`. Docker ou d'autres conteneurs les lisent
   avant qu'ACTA tourne, ou ACTA en a besoin pour joindre sa propre base.
2. **Les secrets partagés avec un autre service** : `HERMES_API_KEY` (identique
   dans ACTA et dans l'assistant) et `KEYCLOAK_ADMIN_CLIENT_SECRET` (dont la
   valeur de référence est générée dans Keycloak par le socle).
3. **Les valeurs qu'ACTA peut appliquer elle-même** : l'adresse de l'assistant,
   le modèle de l'assistant, et les identifiants Google et Microsoft, qu'ACTA
   transmet à Keycloak avec le compte `api-admin`.

Options envisagées :

- **L'application réécrit le `.env` et relance Docker.** Cela couvre tout, mais
  donne à ACTA le contrôle total du serveur (socle et autres applications
  compris) : une faille ou un compte administrateur volé suffirait à le prendre.
  Une mauvaise `DATABASE_URL` arrêterait ACTA, et la correction ne pourrait se
  faire qu'en SSH. L'ADR-0007 serait remis en cause : le module piloterait le
  socle au lieu de seulement le rejoindre.
- **La valeur de l'administrateur est enregistrée dans la base d'ACTA et
  l'emporte sur le `.env`**, sur le modèle de l'ADR-0027. Seule la troisième
  sorte de valeurs est couverte.

## Décision

**Périmètre**
- Sont des Réglages d'installation : l'adresse de l'assistant (`HERMES_URL`), le
  modèle de l'assistant (`OLLAMA_MODEL`), et l'identifiant et le secret de Google
  et de Microsoft.
- Le modèle de l'assistant n'en fait partie que si Hermes respecte le modèle
  demandé à chaque travail (`POST /v1/runs`). Un signalement d'anomalie chez
  Hermes (n° 33072) dit le contraire : un essai sur la version épinglée en
  décide. Si l'essai échoue, le modèle reste dans le `.env`.
- Toutes les autres variables restent dans le `.env` et ne se modifient que sur
  le serveur.

**Enregistrement et effet**
- Le `.env` n'est jamais réécrit. Il donne la valeur par défaut. Une fois
  remplacée par un administrateur, la valeur enregistrée dans la base d'ACTA
  l'emporte, y compris après un déploiement ou une modification ultérieure du
  `.env`.
- Une modification s'applique immédiatement, sans redéploiement ni redémarrage.
  Une demande à l'assistant déjà en cours se termine avec l'ancienne valeur.
- L'administrateur peut, réglage par réglage, revenir à la valeur du fichier.

**Qui et où**
- Tout administrateur peut modifier un Réglage d'installation.
- Chaque réglage apparaît dans l'onglet de l'Administration qui le concerne :
  Google et Microsoft dans « Connexions », adresse et modèle dans
  « Assistant ».
- Chaque réglage indique l'origine de sa valeur : « valeur du fichier », ou
  « remplacée le <date> par <administrateur> », accompagnée alors du bouton
  « Revenir à la valeur du fichier ».

**Historique**
- Chaque modification, et chaque retour à la valeur du fichier, ajoute une
  ligne : réglage, ancienne valeur, nouvelle valeur, administrateur, date.
- L'historique est conservé sans limite de durée et ne s'efface pas,
  administrateur compris.
- Pour un secret, l'historique indique seulement « valeur modifiée ». Une fois
  enregistré, un secret n'est jamais réaffiché : son champ est masqué et ne se
  remplace qu'en ressaisissant la valeur.

**Contrôle de la saisie**
- ACTA contrôle seulement la forme des valeurs (adresse au bon format, champ non
  vide), sans essai réel de connexion.
- Le modèle de l'assistant se saisit librement. Un nom faux fait échouer les
  demandes, avec le message habituel d'absence de réponse.

**Fournisseurs de connexion (règles de l'ADR-0027 conservées)**
- Un fournisseur « non configuré » qui reçoit ses identifiants voit son
  interrupteur devenir utilisable, mais il reste désactivé jusqu'à une
  activation explicite.
- Effacer les identifiants d'un fournisseur activé est refusé : il faut d'abord
  le désactiver, avec les contrôles de l'ADR-0027. Il en va de même pour un
  retour à la valeur du fichier lorsque le fichier n'a pas d'identifiants pour
  ce fournisseur.
- Remplacer les identifiants d'un fournisseur activé demande une confirmation.
  Celle-ci avertit que, si les valeurs sont fausses, les Utilisateurs de ce
  fournisseur ne pourront plus se connecter.

## Conséquences

- Nouvelles données partagées (réglages et historique) : politiques RLS, guards
  NestJS et extension de `scripts/tester-roles.sh` (ADR-0006).
- Les secrets sont enregistrés en clair dans la base, et donc dans ses
  sauvegardes (ADR-0010) : une personne qui obtient une sauvegarde obtient aussi
  ces secrets. Ce risque est accepté, comme pour les données des initiatives. Le
  chiffrement par une clé gardée dans le `.env` a été écarté, car il aurait
  ajouté une valeur à ne jamais perdre.
- ACTA transmet l'identifiant et le secret des fournisseurs à Keycloak, avec le
  rôle `manage-identity-providers` déjà accordé par l'ADR-0027. Une réapplication
  du realm par le socle remet les valeurs du `.env`, puis le démarrage de l'API
  réapplique celles de la base. Entre les deux, Keycloak suit le `.env` quelques
  instants.
- Une modification du `.env` sur le serveur reste sans effet sur un réglage
  remplacé dans l'Administration, tant que personne n'est revenu à la valeur du
  fichier : la personne qui gère le serveur doit le savoir (INSTALL.md).
- Le premier ticket commence par l'essai du modèle demandé à Hermes.

> Rappel : un ADR accepté n'est jamais modifié de sa propre initiative. Pour le
> faire évoluer, on propose un nouvel ADR et on attend une validation explicite.
