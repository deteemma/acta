# Installation de l'application (paquet complet)

Ce document installe **cette application** sur un serveur où le **socle** est déjà
installé (voir le `INSTALL.md` du dépôt `socle`). Dans les exemples, l'application
s'appelle `monappli` et le domaine est `exemple.ch` : remplacez-les par les vôtres.

## 1. Récupérer les fichiers de déploiement

Sur le serveur :

```bash
sudo mkdir -p /opt/applications && sudo chown "$USER" /opt/applications
cd /opt/applications
git clone https://github.com/<propriétaire>/<dépôt>.git monappli
```

Le dépôt est privé : utilisez un jeton GitHub (*fine-grained token*, lecture seule
sur ce dépôt) comme mot de passe lors du `git clone`.

## 2. Autoriser le téléchargement des images (GHCR)

Créez sur GitHub un jeton classique (*Settings › Developer settings › Personal
access tokens › Tokens (classic)*) avec la seule permission `read:packages`, puis :

```bash
docker login ghcr.io -u <votre-compte-github>
# mot de passe : le jeton
```

## 3. Enregistrer l'application dans le socle

```bash
cd /opt/socle
bash scripts/ajouter-application.sh monappli /opt/applications/monappli
# NE PAS utiliser --comptes-test en production
```

Le script crée la base et ses comptes, la route `https://monappli.exemple.ch`,
le realm Keycloak, et remplit `/opt/applications/monappli/.env`.

## 4. Déployer une version

```bash
cd /opt/applications/monappli
APPLICATIONS_DIR=/opt/applications ./deployer.sh monappli 1.0.0
```

Le script sauvegarde la base, applique les migrations, démarre les conteneurs et
attend que l'API réponde.

## 5. Créer le premier administrateur

Dans la console Keycloak (`https://auth.exemple.ch`, compte `admin` du socle) :
realm `monappli` › *Users* › *Add user* (renseigner nom, prénom, e-mail), onglet
*Credentials* › *Set password*, onglet *Role mapping* › *Assign role* ›
`administrateur`.

## 6. Connexion avec Google et Microsoft (facultatif)

Chaque fournisseur demande de créer une « application OAuth ». Adresses de retour
à déclarer (une par fournisseur) :

| Fournisseur | Adresse de retour (*redirect URI*) |
|---|---|
| Google | `https://auth.exemple.ch/realms/monappli/broker/google/endpoint` |
| Microsoft | `https://auth.exemple.ch/realms/monappli/broker/microsoft/endpoint` |

### 6.1 Google

1. Ouvrez https://console.cloud.google.com et connectez-vous avec un compte Google.
2. En haut, sélecteur de projet › **Nouveau projet** › nom `monappli` › **Créer**, puis sélectionnez-le.
3. Menu › **API et services** › **Écran de consentement OAuth** (ou *Google Auth Platform*) › **Commencer** :
   - nom de l'application, e-mail d'assistance ;
   - audience : **Externe** ;
   - coordonnées du développeur : votre e-mail › **Créer**.
4. **Accès aux données** › **Ajouter des champs d'application** : cochez `openid`, `.../auth/userinfo.email`, `.../auth/userinfo.profile` › **Mettre à jour** › **Enregistrer**.
5. **Clients** › **Créer un client** :
   - type : **Application Web** ;
   - nom : `Keycloak monappli` ;
   - **URI de redirection autorisés** › ajoutez l'adresse de retour Google ci-dessus › **Créer**.
6. Copiez l'**ID client** et le **Code secret du client**.
7. **Audience** › **Publier l'application** : sans cette étape, seuls les comptes déclarés comme testeurs peuvent se connecter.

### 6.2 Microsoft

1. Ouvrez https://portal.azure.com et connectez-vous (un compte Microsoft gratuit suffit).
2. Recherchez **Microsoft Entra ID** › **Inscriptions d'applications** › **Nouvelle inscription** :
   - nom : `Keycloak monappli` ;
   - types de comptes : **Comptes dans un annuaire organisationnel et comptes Microsoft personnels** ;
   - URI de redirection : plateforme **Web**, adresse de retour Microsoft ci-dessus › **S'inscrire**.
3. Sur la page de l'application, copiez l'**ID d'application (client)**.
4. **Certificats et secrets** › **Nouveau secret client** › description `keycloak`, expiration 24 mois › **Ajouter**.
5. Copiez immédiatement la colonne **Valeur** (pas « ID du secret ») : elle ne sera plus affichée.
6. Notez la date d'expiration dans votre agenda : il faudra créer un nouveau secret avant cette date,
   puis le saisir dans l'onglet « Connexions » (§ 8) ou dans `.env` (§ 6.3).

### 6.3 Renseigner les identifiants

Deux possibilités, au choix :

- **Sans accès au serveur** : un administrateur les saisit dans
  *Administration › Connexions* (§ 8). Ils s'appliquent immédiatement, sans
  réappliquer le realm ni redémarrer l'API.
- **Sur le serveur**, dans `.env`, comme ci-dessous. Attention : une valeur déjà
  remplacée dans l'Administration l'emporte sur `.env` (§ 8).

Dans `/opt/applications/monappli/.env`, renseignez :

```
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
MICROSOFT_CLIENT_ID=...
MICROSOFT_CLIENT_SECRET=...
```

puis réappliquez le realm :

```bash
bash /opt/socle/scripts/appliquer-realm.sh monappli /opt/applications/monappli/.env
```

puis recréez l'API, pour qu'elle voie les nouveaux identifiants :

```bash
cd /opt/applications/monappli && docker compose up -d --force-recreate api
```

**État initial** (ADR-0027) : tant qu'aucun administrateur n'a fait de choix
dans l'onglet « Connexions », un fournisseur est activé si son identifiant
(`GOOGLE_CLIENT_ID`, `MICROSOFT_CLIENT_ID`) est renseigné dans `.env`, et son
bouton apparaît sur la page de connexion. Un fournisseur dont l'identifiant
reste vide est désactivé et affiché « non configuré ».

Les deux voies diffèrent pour un fournisseur « non configuré » sans choix
enregistré :

- identifiants reçus dans `.env` : il s'active de lui-même au redémarrage de
  l'API (ADR-0027) ;
- identifiants reçus dans l'onglet « Connexions » : il devient « configuré »
  mais **reste désactivé** jusqu'à ce qu'un administrateur l'active.

### 6.4 Admission par Demande d'accès

Une personne inconnue qui se connecte pour la première fois avec Google ou
Microsoft **n'entre pas** dans l'application (ADR-0026) :

- sa connexion crée une **Demande d'accès** en attente, et elle voit une page
  d'attente ;
- un administrateur l'accepte ou la refuse dans *Administration › Demandes
  d'accès*. Le nombre de demandes en attente s'affiche sur l'entrée
  « Administration » du menu ;
- acceptée, elle devient Utilisateur, sans rôle administrateur ni initiative,
  et entre à sa connexion suivante ou en rechargeant sa page d'attente.
  Refusée, elle voit une page de refus ; une demande refusée peut ensuite être
  acceptée ou supprimée (son compte Keycloak est alors supprimé et son e-mail
  libéré). Une demande en attente ne se supprime pas : refusez-la d'abord.

Aucun e-mail n'est envoyé : consultez régulièrement l'onglet. Pour une demande
Microsoft, vérifiez l'identité de la personne avant d'accepter : Microsoft ne
garantit pas l'adresse transmise.

Les comptes créés dans l'onglet « Comptes » (ou dans la console Keycloak, comme
le premier administrateur) se connectent par mot de passe et ne passent jamais
par une Demande d'accès. Un compte Google ou Microsoft n'est jamais rattaché à
un compte existant. La première connexion est refusée, avec le message standard
de Keycloak, si l'e-mail est déjà celui d'un compte ou réservé par une Demande
d'accès, si Google ne l'a pas vérifié, ou si Microsoft n'en transmet pas.

Un mot de passe fait au moins 8 caractères. La règle vaut pour tout nouveau mot
de passe ; ceux déjà choisis restent valables. Après 3 échecs, le compte est
bloqué 15 minutes, administrateurs de l'application compris ; la page de
connexion affiche le même message qu'un mot de passe faux. Le compte de la
console Keycloak n'est pas concerné. Ces réglages sont dans `keycloak/realm.json`.

### 6.5 Onglet « Connexions »

Dans *Administration › Connexions*, tout administrateur active ou désactive
Google et Microsoft (ADR-0027). Ce choix est gardé dans la base de
l'application et l'emporte sur `.env` : l'API le réapplique à Keycloak à chaque
démarrage. Il survit donc à un déploiement, et à une réapplication du realm
suivie du redémarrage de l'API. Un changement fait directement dans la console
Keycloak est écrasé au démarrage suivant.

- La connexion par mot de passe est toujours proposée.
- La désactivation est refusée si plus aucun administrateur au compte actif ne
  pourrait se connecter.
- Entre une réapplication du realm et le démarrage de l'API, Keycloak suit
  `.env` : un fournisseur désactivé peut réapparaître brièvement.

Ce réglage demande le rôle Keycloak `manage-identity-providers` du compte
technique `api-admin`, déclaré dans `keycloak/realm.json`. Tant que le realm
n'est pas réappliqué, le journal de l'API répète toutes les 15 secondes
« Fournisseurs de connexion non réappliqués, nouvel essai dans 15 s » (voir
« Mettre à jour »). Si `KEYCLOAK_ADMIN_CLIENT_SECRET` manque dans `.env`, le
message « KEYCLOAK_ADMIN_CLIENT_SECRET absent » s'affiche une seule fois et le
choix n'est pas réappliqué.

## 7. Assistant (facultatif)

L'assistant utilise une instance **Hermes Agent** réservée à l'application
(service `assistant`, profil Compose `assistant`) et le modèle d'un conteneur
**Ollama** déjà installé sur le serveur, hors de l'application (ADR-0022,
ADR-0023). Sans adresse ou sans clé de Hermes, l'assistant n'apparaît pas et le
reste de l'application fonctionne normalement.

Ce que l'installation garantit :

- Hermes n'a ni port publié, ni nom de domaine, ni accès à Internet, et ne
  rejoint pas le réseau `socle`. Il est sur deux réseaux internes :
  - `monappli_assistant` : l'API et Hermes, rien d'autre ;
  - `monappli-assistant-modele` : Hermes, Ollama et l'API, qui demande
    directement à Ollama les avis d'orientation, les tours et les conclusions
    des séances de questionnement (ADR-0035).
- Sa configuration est `hermes/config.yaml` : aucun outil, ni mémoire, ni skill
  écrit par Hermes, ni révision automatique, ni titre de session ; journaux
  limités aux avertissements. `deployer.sh` la déploie avec la version.
- Ses données sont en mémoire vive (`tmpfs`) : rien n'est écrit sur disque ni
  sauvegardé. **Un redémarrage de Hermes efface ses travaux en cours** : les
  demandes concernées deviennent « Échouée, assistant indisponible ».

### 7.1 Prérequis

- Ollama tourne dans un conteneur nommé `ollama`, avec le modèle indiqué par
  `OLLAMA_MODEL` (par défaut `batiai/gemma4-26b:iq4`) et une taille de contexte d'au moins
  64 000 tokens.
- Mémoire libre : 2 Go pour Hermes (réglage `ASSISTANT_MEM_LIMIT`, qui inclut les
  512 Mo de `ASSISTANT_TMPFS_SIZE`).

### 7.2 Mise en service

Dans `/opt/applications/monappli/.env` :

```bash
cd /opt/applications/monappli
# Clé aléatoire de 48 caractères, jamais recopiée ailleurs que dans ce fichier
echo "HERMES_API_KEY=$(openssl rand -hex 24)" >> .env
```

puis, avec un éditeur, compléter ou modifier :

```
COMPOSE_PROFILES=assistant
HERMES_URL=http://assistant:8642
OLLAMA_URL=http://ollama:11434
OLLAMA_MODEL=batiai/gemma4-26b:iq4    # nom exact donné par « ollama list »
ORIENTATION_NIGHTLY_TIME=02:00        # heure du passage de nuit (voir ci-dessous)
ORIENTATION_ATTEMPTS=1                # tentatives d'un avis, de 0 à 3 (0 : aucun avis)
ORIENTATION_RETRY_DELAY_MINUTES=30    # délai entre deux tentatives, de 5 à 180 minutes
APP_TIMEZONE=Europe/Zurich            # fuseau horaire d'ACTA
```

**Avis d'orientation.** Chaque jour, à `ORIENTATION_NIGHTLY_TIME`, ACTA prépare un
avis pour chaque initiative non archivée qui a changé depuis son dernier avis. Au
premier passage, toutes les initiatives en reçoivent un : le modèle est alors
occupé longtemps, mais les demandes des Utilisateurs passent toujours avant. Si
ACTA est arrêté à cette heure, le passage a lieu à son redémarrage, le même jour ;
installer la version après cette heure lance donc un premier passage aussitôt.
Un avis qui échoue est relancé après `ORIENTATION_RETRY_DELAY_MINUTES`, tant qu'il
reste des tentatives (`ORIENTATION_ATTEMPTS`) ; toutes échouées, le précédent avis
reste et l'initiative est reprise la nuit suivante. Ollama injoignable ne consomme
pas de tentative : l'avis attend son retour. À 0 tentative, aucun avis n'est
préparé et les avis existants restent affichés. Une valeur absente, vide ou hors
bornes vaut la valeur de départ (02:00, 1 tentative, 30 minutes). Un administrateur
peut remplacer ces trois valeurs dans *Administration › Assistant* (§ 8), sans
redémarrage : la nouvelle valeur vaut dès le prochain passage de nuit.
Sans `OLLAMA_URL`, il n'y a ni avis, ni passage de nuit, ni séance de
questionnement ; le reste de l'assistant fonctionne. Après un changement :
`docker compose up -d api`.

`APP_TIMEZONE` fixe aussi la date du jour dont dépendent les retards d'échéance
et les actions suggérées.

L'adresse (`HERMES_URL`) peut aussi être saisie par un administrateur dans
*Administration › Assistant* (§ 8) : dès que `HERMES_API_KEY` est dans `.env`,
l'onglet apparaît. Tant qu'aucune adresse n'est donnée, il ne montre que ses
Réglages d'installation (adresse et modèle) ; les paramètres de l'assistant et
l'assistant des Utilisateurs apparaissent une fois l'adresse saisie.

Pour changer de modèle plus tard, l'installer d'abord dans Ollama, puis :

- soit le saisir dans *Administration › Assistant* (§ 8) : il s'applique
  immédiatement, aux demandes suivantes ;
- soit modifier `OLLAMA_MODEL` dans `.env`, puis
  `docker compose up -d api assistant` (voir § 8 si le modèle a été remplacé
  dans l'Administration).

Aucune nouvelle version n'est nécessaire. ACTA indique le modèle à Hermes à
chaque demande ; un nom de modèle faux fait échouer les demandes, avec le
message habituel d'absence de réponse.

Déployer la version (§ 4), puis brancher Ollama sur le réseau interne de
l'application et vérifier :

```bash
APPLICATIONS_DIR=/opt/applications ./deployer.sh monappli <version>
docker network connect monappli-assistant-modele ollama
docker compose exec assistant curl -s -o /dev/null -w "%{http_code}\n" http://ollama:11434/api/tags  # 200
docker compose exec assistant curl -s -m 5 -o /dev/null -w "%{http_code}\n" https://example.com      # 000 : pas d'Internet
docker compose exec api wget -qO- http://assistant:8642/health                                        # {"status": "ok"...}
docker compose exec api wget -qO- http://ollama:11434/api/version                                     # {"version": ...}
```

Le branchement d'Ollama se garde après un redémarrage du serveur. Il est à
refaire seulement si le réseau `monappli-assistant-modele` a été supprimé (par
exemple après un `docker compose down`).

L'API, elle, rejoint ce réseau d'elle-même au déploiement (`compose.yaml`). Sur
une installation d'avant la 1.9.0 où l'assistant est déjà en service, il suffit
donc de vérifier que `OLLAMA_URL` est remplie dans `.env`, de déployer, puis de
lancer la dernière des vérifications ci-dessus.

### 7.3 Retirer l'assistant

Vider `HERMES_URL` et `HERMES_API_KEY` dans `.env`, retirer `assistant` de
`COMPOSE_PROFILES`, puis lancer les commandes ci-dessous. Sans clé, l'assistant
disparaît, même si une adresse a été saisie dans l'Administration (§ 8) ; vider
la seule adresse du fichier ne suffit pas dans ce cas.

```bash
docker compose stop assistant && docker compose rm -f assistant
docker network disconnect monappli-assistant-modele ollama
docker compose up -d api
```

### 7.4 Accès depuis le poste de développement

Pour essayer l'assistant sur `https://monappli.localhost` avec l'instance Hermes
et Ollama du serveur, sans publier leurs ports : un tunnel SSH, ouvert depuis le
poste, relie un port local à chacun des deux conteneurs en passant par l'hôte du
serveur.

1. Dans le `.env` **local** (jamais versionné), ajouter :

   ```
   HERMES_URL=http://host.docker.internal:8642
   HERMES_API_KEY=<la valeur de HERMES_API_KEY du .env du serveur>
   OLLAMA_URL=http://host.docker.internal:11434   # seulement pour essayer les avis d'orientation et les séances
   ```

   Avec `OLLAMA_URL`, le passage de nuit du poste fait travailler le modèle du
   serveur, pour toutes les initiatives du poste : le retirer après l'essai.

   Ne pas ajouter `assistant` à `COMPOSE_PROFILES` en local : aucune instance
   Hermes ne tourne sur le poste.

2. Ouvrir le tunnel dans un terminal Git Bash, et le laisser ouvert :

   ```bash
   bash scripts/ouvrir-acces-assistant.sh vps   # « vps » : alias SSH du serveur
   ```

   Le script lit l'adresse des conteneurs Hermes et Ollama sur le serveur (elle
   change à leur redémarrage : relancer alors le script).

3. Redémarrer l'API locale : `docker compose up -d api`.

4. Vérifier depuis le conteneur de l'API :

   ```bash
   docker compose exec api wget -qO- http://host.docker.internal:8642/health
   docker compose exec api wget -qO- http://host.docker.internal:11434/api/version
   ```

Fermer le tunnel (Ctrl+C) coupe l'accès : les demandes restent alors « En
attente, assistant momentanément indisponible ». Pour revenir à une application
sans assistant, vider `HERMES_URL` et `HERMES_API_KEY` dans le `.env` local et
redémarrer l'API.

## 8. Réglages d'installation (Administration)

Certaines valeurs de `.env` peuvent être remplacées par un administrateur depuis
l'Administration, sans accès au serveur (ADR-0029). Ce sont les **Réglages
d'installation** :

| Variable de `.env` | Onglet de l'Administration |
|---|---|
| `HERMES_URL` (adresse de l'assistant) | « Assistant » |
| `OLLAMA_MODEL` (modèle de l'assistant) | « Assistant » |
| `ORIENTATION_NIGHTLY_TIME`, `ORIENTATION_ATTEMPTS`, `ORIENTATION_RETRY_DELAY_MINUTES` (passage de nuit des avis d'orientation) | « Assistant », seulement si l'assistant est installé (adresse et `HERMES_API_KEY`) et `OLLAMA_URL` donnée |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | « Connexions » |
| `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET` | « Connexions » |

Toutes les autres variables (connexions au socle, Docker, limites mémoire,
`HERMES_API_KEY`, `KEYCLOAK_ADMIN_CLIENT_SECRET`, `OLLAMA_URL`…) ne se modifient
que dans `.env`, sur le serveur.

**Ce que la personne qui gère le serveur doit savoir :**

- ACTA ne réécrit jamais `.env`. La valeur saisie dans l'Administration est
  enregistrée dans la base de l'application.
- `.env` donne la valeur par défaut. **Une valeur remplacée dans
  l'Administration l'emporte sur `.env`**, y compris après un déploiement ou une
  modification ultérieure de `.env`, **tant que personne n'est revenu à la valeur
  du fichier**. Modifier dans `.env` un réglage remplacé reste donc sans effet.
- Chaque réglage indique l'origine de sa valeur : « valeur du fichier », ou
  « remplacée le <date> par <administrateur> » avec le bouton « Revenir à la
  valeur du fichier ». Avant de modifier un de ces réglages dans `.env`,
  vérifiez cette origine dans l'onglet ; si la valeur est remplacée, demandez à
  un administrateur de revenir à la valeur du fichier (ou modifiez-la
  directement dans l'Administration).
- Le retour à la valeur du fichier est refusé lorsque le fichier ne donne pas
  de valeur et que l'application en a besoin : adresse de l'assistant absente
  de `.env`, ou identifiants d'un fournisseur activé absents de `.env` (il faut
  d'abord désactiver le fournisseur). Pour le modèle, `compose.yaml` donne
  toujours une valeur par défaut (`batiai/gemma4-26b:iq4`) quand `OLLAMA_MODEL`
  est vide : le retour au fichier revient alors à ce modèle.
- Une modification dans l'Administration s'applique immédiatement, sans
  redéploiement ni redémarrage ; une demande à l'assistant déjà en cours se
  termine avec l'ancienne valeur. De même, un passage de nuit déjà commencé garde
  ses valeurs, et le passage a lieu une fois par jour : une nouvelle heure vaut
  pour le lendemain si celui du jour a déjà eu lieu ; sinon, une heure déjà passée
  le lance aussitôt. À l'inverse, une modification de `.env` n'est
  vue qu'après la recréation de l'API (`docker compose up -d api`).
- Chaque modification et chaque retour à la valeur du fichier sont tracés dans
  l'historique de l'onglet (réglage, ancienne et nouvelle valeur,
  administrateur, date). Cet historique ne s'efface pas.
- Identifiants Google et Microsoft : ACTA les transmet à Keycloak dès leur
  enregistrement, puis les réapplique à chaque démarrage de l'API. Une
  réapplication du realm (`appliquer-realm.sh`) remet dans Keycloak les valeurs
  de `.env` : redémarrez ensuite l'API (`docker compose up -d --force-recreate
  api`) pour rétablir celles de l'Administration.

**Secrets et sauvegardes.** Les secrets clients de Google et de Microsoft saisis
dans l'Administration ne sont jamais réaffichés : l'écran indique seulement
qu'un secret est enregistré, et l'historique « valeur modifiée ». Ils sont
toutefois **enregistrés en clair dans la base**, et figurent donc dans **toutes
ses sauvegardes** (celles que `deployer.sh` fait avant chaque déploiement dans
`sauvegardes/`, celles de la nuit, qui sont chiffrées, et toute autre copie de la
base, ADR-0010). Une personne qui
obtient une sauvegarde obtient aussi ces secrets : protégez les sauvegardes
comme le fichier `.env`. Ce risque est
accepté (ADR-0029).

## 9. APK du mobile (Android)

Les BA installent ACTA mobile à partir d'un APK Android, téléchargé à l'adresse
publique fixe `https://monappli.exemple.ch/mobile/acta.apk`. Cet APK ne parle
qu'au serveur de production. Il se construit sur le poste de développement
Windows, sans compte Expo ni EAS. Outils du poste : `mobile/AGENTS.md`.

**À faire seulement pour une version qui change le mobile** (code de `mobile/`,
ou de `shared/` qu'il utilise). L'APK porte le numéro de la version déployée
par `deployer.sh`. Le mobile annonce une nouvelle version quand l'APK publié a
un numéro plus élevé que le sien (ADR-0031).

### 9.1 Construire et déposer l'APK

Sur le poste de développement, dans Git Bash, une fois la version validée :

1. Construire l'APK, avec le numéro de la version à déployer (environ un quart
   d'heure) :

   ```bash
   bash scripts/construire-apk.sh 1.6.0
   ```

   Le script signe l'APK avec la clé de signature (9.2). Il s'arrête si
   l'identifiant obtenu n'est pas `fr.socle_eagtasq.acta_mobile`, si la
   signature n'est pas celle de la clé, ou si l'APK ne démarre pas sur
   l'émulateur Android du poste (`mobile/AGENTS.md`). L'APK sort dans
   `mobile/android/app/build/outputs/apk/release/app-release.apk`.
2. La responsable fonctionnelle installe cet APK sur un téléphone Android et le
   valide avant le déploiement. Copie sur le téléphone branché en USB (outil
   PowerShell, voir `mobile/AGENTS.md`) :
   `& scripts\copier-apk-telephone.ps1 -Apk mobile\android\app\build\outputs\apk\release\app-release.apk -Name acta.apk`.
3. Déployer la version (§ 4), puis déposer l'APK et son numéro sur le serveur :

   ```bash
   SSH=/c/Windows/System32/OpenSSH/ssh.exe bash scripts/publier-apk.sh <hôte ssh> monappli 1.6.0
   ```

   Le script relit dans l'APK son identifiant et son numéro, puis les dépose
   dans `/opt/applications/monappli/apk/` : `acta.apk` et `version.txt`. Ce
   dossier est hors de l'image et n'appartient pas au dépôt Git : il est
   conservé d'un déploiement à l'autre. L'API le lit à chaque demande, sans
   redémarrage.
4. Vérifier : `https://monappli.exemple.ch/mobile/acta.apk` se télécharge, et
   `https://monappli.exemple.ch/api/config` donne `"latestApkVersion":"1.6.0"`.

Après une construction de l'APK, `mobile/android/` est celui de l'APK. Pour
revenir à l'application de développement « ACTA dev » :
`cd mobile && npx expo prebuild --platform android --clean`.

Redéployer une version plus ancienne du serveur ne touche pas à l'APK publié.
Un APK défectueux se corrige par un nouvel APK, avec un numéro plus élevé.

### 9.2 Clé de signature

Android n'installe une nouvelle version par-dessus l'ancienne que si elle est
signée par **la même clé**. Cette clé est créée une seule fois, sur le poste de
développement, hors du dépôt :

```bash
bash scripts/construire-apk.sh --creer-cle
```

Elle est rangée dans `%USERPROFILE%\.acta-mobile\` (ou `$ACTA_CLE_DIR`) :
- `acta-release.p12` : la clé ;
- `signature.properties` : son mot de passe et son alias.

**Sauvegarde, par la responsable fonctionnelle**, aussitôt après la création :
dans son gestionnaire de mots de passe, une entrée « Clé de signature ACTA
mobile » qui contient le mot de passe (ligne `storePassword`), l'alias (`acta`)
et le fichier `acta-release.p12` en pièce jointe. Pour un nouveau poste,
recopier les deux fichiers dans `%USERPROFILE%\.acta-mobile\`.

Ne jamais relancer `--creer-cle` si la clé existe (le script refuse de la
remplacer). **Une clé perdue** empêche de mettre à jour l'application : chaque
BA devrait désinstaller ACTA mobile avant d'installer la nouvelle version, ce
qui efface du téléphone ses créations en attente, non envoyées.

## Mettre à jour

Pour chaque nouvelle version : `APPLICATIONS_DIR=/opt/applications ./deployer.sh monappli <version>`.
Si la version change le mobile, construire et déposer aussi l'APK (§ 9).
Si `keycloak/realm.json` a changé dans la version, recopiez-le dans le socle,
réappliquez-le, puis redémarrez l'API (à la première application, le script
ajoute aussi au `.env` le secret du compte technique `api-admin`, qui sert aux
écrans d'administration des comptes) :

```bash
cp /opt/applications/monappli/keycloak/realm.json /opt/socle/keycloak/realms/monappli.json
bash /opt/socle/scripts/appliquer-realm.sh monappli /opt/applications/monappli/.env
cd /opt/applications/monappli && docker compose up -d --force-recreate api
```

La recréation de l'API rétablit le choix fait dans l'onglet « Connexions »
(voir 6.5) et les identifiants remplacés dans l'Administration (voir 8). Les comptes et les Demandes d'accès ne changent pas.
