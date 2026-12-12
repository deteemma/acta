# 01: Procédure de déploiement documentée dans le dépôt

**What to build:** La procédure complète de déploiement d'une version est écrite dans le dépôt, dans `docs/deployer.md`, et la ligne « Déployer » de `CLAUDE.md` y renvoie. Un agent qui déploie y trouve toutes les étapes sans relire le workflow GitHub ni reconstituer la méthode depuis sa mémoire personnelle.

**Blocked by:** —

**Status:** ready-for-agent

Origine : rétrospective du chantier des thèmes, 12.12.2026 (piste 4). Pour déployer la 1.8.0, l'agent a dû relire `.github/workflows/publier-image.yml` pour retrouver que le numéro de version vient seulement de l'étiquette git. Le reste de la méthode n'existe que dans une note de mémoire propre à ce poste (`serveur-de-production.md`), où elle est éparpillée dans l'historique des versions 1.1.0 à 1.8.0.

- [ ] `docs/deployer.md` décrit, dans l'ordre, les étapes qui ont marché aux versions 1.1.0 à 1.8.0 :
  1. choix du numéro avec la responsable ; APK à publier seulement si le mobile change ;
  2. étiquette `vX.Y.Z` (seule source du numéro de version), puis poussée de `main` et de l'étiquette ;
  3. attente de la publication de l'image (`gh run watch` sur `publier-image.yml`) ;
  4. sur le serveur, `git checkout vX.Y.Z` dans le dossier de l'application ;
  5. lancement détaché : `setsid nohup bash ./deployer.sh <application> X.Y.Z > /tmp/deploiement-X.Y.Z.log 2>&1 < /dev/null &`, dans une connexion SSH qui se termine aussitôt ;
  6. une seule relecture du journal, environ 3 minutes plus tard (commande lancée en arrière-plan) : attendre « version X.Y.Z en service » ;
  7. vérification **depuis le PC** que les sites répondent, et que le conteneur Caddy du socle tourne.
- [ ] Les pièges qui changent la façon de faire y sont, avec leur raison : règle LIMIT du pare-feu (regrouper les commandes en une connexion, espacer les vérifications), connexion SSH coupée après dix minutes de silence, `ssh.exe` de Windows à utiliser depuis Git Bash, `curl` du serveur vers sa propre adresse publique qui échoue toujours, contexte Docker `vps` à ne pas laisser actif.
- [ ] Aucune donnée sensible : le dépôt est public sur GitHub. Ni adresse IP, ni port SSH, ni utilisateur : le document parle de l'alias SSH `vps` et renvoie à la configuration SSH du poste.
- [ ] `CLAUDE.md`, ligne « Déployer » du tableau des commandes : pointeur vers `docs/deployer.md`, sans recopier la procédure.
- [ ] La note de mémoire `serveur-de-production.md` ne garde que ce qui reste propre à ce poste et à ce serveur (accès, historique des incidents) et renvoie à `docs/deployer.md` pour la procédure.
