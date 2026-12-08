# 01: Passage du socle à PostgreSQL 18.7

**What to build:** Faire passer le PostgreSQL du socle (une base par application, plus Keycloak) de la version 17.12 à la version 18.7, d'abord sur le PC puis en production. La 17.12 est la dernière version 17 publiée (vérifié le 08.12.2026), la 18.7 la dernière version 18. Rien ne change pour l'utilisateur d'ACTA ni de mesuraTemporis, en dehors d'une coupure de quelques minutes en production.

**Blocked by:** aucun

**Status:** done (validé par la responsable fonctionnelle le 08.12.2026)

## Ce qui rend ce passage différent d'une mise à jour mineure

- **Les données ne se reprennent pas telles quelles.** Une version majeure ne lit pas les fichiers de la précédente. Il faut exporter toutes les bases (`pg_dumpall`), démarrer la 18 sur un volume neuf puis réimporter.
- **L'image 18 range ses données ailleurs.** Le volume se monte désormais sur `/var/lib/postgresql`, et les données vont dans `/var/lib/postgresql/18/docker`. L'ancien montage (`/var/lib/postgresql/data`) est refusé par l'image 18.
- **La sauvegarde avant déploiement des applications** (`deployer.sh` d'acta, de mesuraTemporis et du modèle d'application) utilise un client `postgres:17.12-alpine`. Un `pg_dump` 17 refuse de sauvegarder un serveur 18 : sans correction, le prochain déploiement s'arrêterait à l'étape « Sauvegarde ». Un `pg_dump` 18 sauvegarde aussi bien un serveur 17 : la correction peut donc passer avant la bascule.
- **Sommes de contrôle des données.** La 18 les active par défaut sur un volume neuf. Elle détecte ainsi une corruption du disque, pour un coût processeur négligeable à notre volume. La 17 ne les avait pas.

## Ce qui ne pose pas de problème (vérifié le 08.12.2026)

| Point | Constat |
|---|---|
| Keycloak 26.8.2 | PostgreSQL 18 est pris en charge depuis Keycloak 26.5. Keycloak démarre sur la copie en 18.7 (essai ci-dessous). |
| PowerSync et réplication | Plus utilisés en production : la migration 0056 d'acta a retiré la publication, et aucun slot de réplication ni conteneur PowerSync ne tourne. Rien à reprendre. |
| Mots de passe | Tous les comptes sont en SCRAM-SHA-256. La 18 déconseille l'ancien format MD5, qu'aucun compte n'utilise. |
| Extensions | Aucune extension en dehors de `plpgsql`. |
| Place disque en production | 404 Go libres ; les bases font en tout environ 42 Mo. |
| Réglages du socle | Tous acceptés par la 18 (`wal_level=logical`, `shared_buffers=256MB`, etc.). |

## Essai du 08.12.2026 sur le PC

Script : `.scratch/mise-a-jour-postgresql-18/essai/essai-pg18.sh`. Le socle local (17.12) n'est que lu. Les bases sont copiées avec `pg_dumpall` 18.7 vers un conteneur PostgreSQL 18.7 à part (volume et réseau propres, `postgres/initdb` du socle monté comme en production), puis réimportées. Tout est supprimé à la fin.

| Point vérifié | Résultat |
|---|---|
| Copie puis réimport | 2,1 Mo ; réimport en 6 s. Trois messages attendus : les rôles `postgres` et `keycloak` et la base `keycloak` existent déjà (créés par l'image et par `initdb`). |
| Données | **Identiques**, nombre de lignes comparé table par table : acta (54 tables, 1 198 lignes), keycloak (101 tables, 3 435 lignes), mesura_temporis, modele et leurs bases PowerSync locales. |
| Comptes | Tous recréés, avec leurs mots de passe d'origine. |
| Emplacement des données | `/var/lib/postgresql/18/docker`, sommes de contrôle actives. |
| Keycloak 26.8.2 | Démarre en 10 s sur la copie, sans erreur ; les 4 realms sont présents. |

Pas encore vérifié : ACTA elle-même sur PostgreSQL 18 (étape 2 ci-dessous).

## Plan (après validation)

1. **Dépôts** (une branche par dépôt) :
   - socle : `compose.yaml` passe à `postgres:18.7-alpine`. Il utilise un volume neuf, `postgres18-data`, monté sur `/var/lib/postgresql`. L'ancien volume `postgres-data` reste intact pour un retour arrière. `INSTALL.md` reçoit la procédure de changement de version majeure.
   - acta, mesuraTemporis, modele-application : `deployer.sh` et `README.md` (restauration) utilisent `postgres:18.7-alpine`.
2. **PC** : bascule du socle local par la même procédure qu'en production, puis ACTA démarrée et vérifiée : `pnpm lint`, `pnpm typecheck`, `bash scripts/tester-roles.sh`, connexion, puis une action créée et modifiée. Validation par la responsable fonctionnelle sur acta.localhost.
3. **Production**, dans un créneau convenu (environ 5 minutes de coupure pour acta, mesuraTemporis et la connexion Keycloak) :
   1. arrêt des API d'acta (avec l'assistant) et de mesuraTemporis ;
   2. sauvegarde complète `pg_dumpall` (client 18.7) dans `/home/ubuntu/backup-socle-AAAA-MM-JJ-avant-pg18.sql` ;
   3. `git pull` du socle, puis `docker compose up -d postgres` sur le volume neuf ;
   4. réimport, puis comparaison du nombre de lignes table par table avec l'ancienne base (relancée à part, en lecture) ;
   5. redémarrage de Keycloak, des API et de l'assistant ; vérification de la connexion et de l'affichage dans acta et mesuraTemporis.
   - **Retour arrière** : remettre `postgres:17.12-alpine` et l'ancien volume dans `compose.yaml`, puis `docker compose up -d postgres`. C'est immédiat, et rien n'est perdu tant que les applications sont restées arrêtées pendant la vérification.
4. Aucune nouvelle version d'acta ni de mesuraTemporis : `deployer.sh` corrigé sert à leur prochain déploiement.

## Questions à la responsable fonctionnelle

1. **Créneau.** Quand faire la coupure d'environ 5 minutes en production ? Pendant ce temps, acta, mesuraTemporis et la connexion sont indisponibles.
2. **Ancien volume.** Faut-il garder l'ancien volume 17 en production après la bascule, et combien de temps ? Proposition : jusqu'à votre essai en production, puis suppression à votre demande, comme pour les anciennes images de Hermes.
3. **Autres dépôts.** Faut-il modifier aussi mesuraTemporis et le modèle d'application (`deployer.sh` et `README.md`) dans le même chantier ?

## Commentaires

### 08.12.2026 — Décisions de la responsable fonctionnelle

1. Créneau : **tout de suite**.
2. Ancien volume 17 **supprimé** après la bascule (la sauvegarde complète `pg_dumpall` reste).
3. mesuraTemporis et le modèle d'application corrigés dans le même chantier.

### 08.12.2026 — Bascule du PC

- Script : `.scratch/mise-a-jour-postgresql-18/essai/bascule-pg18.sh`, lancé depuis le dossier du socle. Coupure de 67 s (18:06:23 – 18:07:30).
- Sauvegarde complète : `C:\nvm4w\socleApp\backup-socle-2026-12-08-avant-pg18.sql`.
- Données identiques table par table dans les 7 bases ; Keycloak 26.8.2 démarré en 7 s ; API d'acta et de mesuraTemporis en bonne santé. Caddy a été recréé au passage (quelques secondes, sans effet).
- `bash scripts/tester-roles.sh` : tous les contrôles passent sur PostgreSQL 18.7.
- Commits : socle `2a3420a`, mesuraTemporis `c286fb2`, modele-application `60becb4`, acta `16d260b` (branche `mise-a-jour-postgresql-18`). Envoi vers GitHub refusé par les autorisations de Claude Code : en attente de l'accord de la responsable.

### 08.12.2026 — Bascule de la production

- Envoi des quatre dépôts autorisé par la responsable ; acta fusionnée dans `main` (`4730168`). Ancien volume 17 du PC supprimé à sa demande.
- Le dépôt du socle est **privé** sur GitHub et le serveur n'a pas d'accès en lecture : le commit `2a3420a` lui a été transmis par un paquet git (`git bundle`, contrôlé par md5), puis `git pull --ff-only` depuis ce paquet.
- Bascule lancée à 17:14 (heure du serveur). Sauvegarde complète : `/home/ubuntu/backup-socle-2026-12-08-avant-pg18.sql` (972 Ko). Données identiques table par table : acta (54 tables, 688 lignes), keycloak (101 tables, 2 600 lignes), mesuratemporis (8 tables, 18 lignes).
- **Incident : coupure de 2 h 26 au lieu d'environ 1 minute.** Le script, lancé par `nohup` dans une connexion SSH restée ouverte, a été tué quand cette connexion a été coupée, juste après le redémarrage de Keycloak. Les API d'acta et de mesuraTemporis sont restées arrêtées. La relecture prévue du journal est tombée sur une coupure réseau passagère du PC, et l'arrêt n'a été vu qu'à 19:40. Les API ont été relancées à 19:40 ; acta, mesuraTemporis et la connexion répondent. Les fournisseurs de connexion ont été réappliqués à Keycloak sans erreur. Leçon : un traitement long sur le serveur se lance avec `setsid`, par une connexion SSH qui rend la main aussitôt ; la fin se vérifie par le résultat attendu (ici, les API en service), pas seulement par le journal.
- Ancien volume `socle_postgres-data` supprimé, à la demande de la responsable.

### 08.12.2026 — Validation

Essai de la responsable fonctionnelle dans ACTA en production : tout fonctionne. Ticket validé.
