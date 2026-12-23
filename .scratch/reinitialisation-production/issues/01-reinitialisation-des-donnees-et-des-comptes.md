# 01: Réinitialisation des données et des comptes d'acta et de mesuraTemporis en production

**What to build:** Remettre à zéro toutes les données et tous les comptes d'acta (1.8.0) et de mesuraTemporis (1.3.1) sur le VPS. Recréer dans chaque application un compte `admin`, mot de passe `admin` à changer à la première connexion, rôle `administrateur`. Garder le paramétrage des connexions Google et Microsoft, de Hermes et de l'IA.

**Blocked by:** aucun

**Status:** ready-for-human (réalisé le 23.12.2026, reste la première connexion de la responsable avec `admin` dans les deux applications)

## Décisions de la responsable (23.12.2026)

- **Comptes** : tous supprimés dans les deux realms (`alice`, l'ancien `admin` de mesuraTemporis, les comptes Google et Microsoft), sauf le compte de service `api-admin`. Les realms eux-mêmes sont gardés tels quels (clients, fournisseurs, clés).
- **Nouveau compte** : `admin` / `admin`, mot de passe temporaire, rôle de realm `administrateur`. Pas d'adresse e-mail, de prénom ni de nom : Keycloak les demande à la première connexion (profil utilisateur du realm). Si l'adresse saisie est celle d'un compte Google ou Microsoft, ce compte se rattachera à `admin` au lieu de créer une demande d'accès.
- **Données** : bases supprimées, recréées comme par `socle/scripts/ajouter-application.sh` (propriétaire, droits par défaut), puis migrations de la version en service rejouées. Les données de référence d'acta (BABOK, Agile, modèles de page, statuts, quota) sont celles d'une installation neuve.
- **Paramétrage gardé** : les identifiants Google et Microsoft, `HERMES_URL` et `OLLAMA_MODEL` sont dans les `.env`, qui restent intacts. La configuration des fournisseurs dans Keycloak est gardée avec les realms. Les réglages en base sont revenus aux valeurs par défaut, déjà identiques aux valeurs d'avant (voir relevé).
- **Aucune sauvegarde** : ni avant l'opération, ni les anciennes sauvegardes de déploiement (`sauvegardes/*.dump`, supprimées). L'opération est irréversible.
- **Téléphones** : les envois hors ligne en attente sont perdus. Personne n'a été prévenu.
- **Assistant d'acta** : redémarré (données en mémoire effacées).
- **Opération ponctuelle** : aucun script gardé dans le socle. Le script exécuté est conservé ici pour mémoire : `reinitialisation.sh`.

## Déroulement (23.12.2026, 07:00 à 07:02, heure du serveur)

Script `reinitialisation.sh`, lancé détaché (`setsid nohup`). Journal : `/tmp/reinitialisation.log` sur le serveur. Coupure des deux applications : environ une minute.

Premier lancement arrêté dès la connexion à Keycloak, avant toute modification : la lecture de `/opt/socle/.env` échouait sous `set -o pipefail` (variable absente). Corrigé, puis relancé.

## Relevé des réglages

| Réglage | Avant | Après |
|---|---|---|
| acta `app_settings` (quota, assistant) | 500 / 1 / 20 / 60 / 16000 | identique |
| acta `installation_setting`, `identity_provider_setting` | vides | vides |
| mesuraTemporis `identity_provider_setting` | microsoft activé | vide : activé par défaut s'il est configuré (`isProviderEnabled`) |
| Fournisseurs Keycloak acta | google et microsoft activés | identique |
| Fournisseurs Keycloak mesuraTemporis | google et microsoft activés | identique |

## Contrôles

- acta : 57 migrations, référentiels présents (30 tâches BABOK, 22 modèles de page, 28 statuts de ticket), 0 utilisateur, 0 initiative, 0 ticket, 0 demande à l'assistant.
- mesuraTemporis : 5 migrations, 0 utilisateur, 0 projet, 0 saisie de temps.
- Keycloak : dans chaque realm, `admin` (activé, action requise `UPDATE_PASSWORD`, rôle `administrateur`) et le compte de service.
- Conteneurs `acta-api-1`, `acta-assistant-1` et `mesuratemporis-api-1` en état healthy, `socle-caddy-1` en service.
- Depuis le PC : https://acta.socle-eagtasq.fr et https://mesuratemporis.socle-eagtasq.fr en 200, configurations OpenID des deux realms en 200.

## Reste à faire

- [ ] Première connexion avec `admin` / `admin` sur acta : changement du mot de passe, saisie de l'adresse e-mail, du prénom et du nom.
- [ ] Même chose sur mesuraTemporis.
