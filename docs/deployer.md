# Déployer une version en production

Procédure suivie pour les versions 1.1.0 à 1.9.2. `deployer.sh` (sauvegarde,
migrations, démarrage) tourne **sur le serveur** ; ce document couvre ce qu'il y
a autour. Installer un nouveau serveur ou une autre application : `INSTALL.md`.

`vps` est l'alias SSH du serveur, défini dans la configuration SSH du poste. Le
dépôt est public : ni adresse IP, ni port, ni utilisateur ici.

## Étapes

1. **Numéro de version**, choisi par Claude à la suite des versions précédentes et
   annoncé à la responsable fonctionnelle, qui demande le déploiement. Un APK n'est
   publié que si le mobile change (`INSTALL.md`, § 9).

2. **Étiquette.** Elle est la seule source du numéro : aucun fichier à modifier.
   `main` est à jour, poussée, et sa CI est verte.

   ```bash
   git push origin main
   git tag vX.Y.Z && git push origin vX.Y.Z
   ```

3. **Image.** L'étiquette lance `publier-image.yml` (environ 7 minutes). Lancer
   l'attente en arrière-plan ; continuer seulement si le code est 0.

   ```bash
   ID=$(gh run list --workflow publier-image.yml --branch vX.Y.Z --limit 1 --json databaseId -q '.[0].databaseId')
   gh run watch "$ID" --exit-status --interval 20 > /dev/null; echo "code $?"
   ```

4. **Déploiement**, en une seule connexion SSH (délai de la commande : 5 minutes ;
   la 1.9.0 et ses 12 migrations ont pris 30 secondes). Le `git checkout` vient d'abord,
   pour lancer le `deployer.sh` de la version déployée. `setsid nohup` détache le
   traitement : il survit à une coupure de la connexion, qui attend la fin sur
   le serveur et rend le journal.

   ```bash
   /c/Windows/System32/OpenSSH/ssh.exe -o BatchMode=yes vps 'cd /opt/applications/<application> &&
     git fetch --tags --quiet && git checkout --quiet vX.Y.Z && git describe --tags &&
     (setsid nohup bash ./deployer.sh <application> X.Y.Z > /tmp/deploiement-X.Y.Z.log 2>&1 < /dev/null &)
     for i in $(seq 60); do
       grep -qE "Assistant en service|Échec|interrompu|ne répond pas" /tmp/deploiement-X.Y.Z.log && break; sleep 3
     done
     tail -40 /tmp/deploiement-X.Y.Z.log; docker ps --format "{{.Names}} {{.Image}} {{.Status}}"'
   ```

   Réussi quand le journal contient « version X.Y.Z en service », puis
   « Assistant en service » (dernière ligne, si l'assistant est installé).

5. **Contrôles.** Depuis `docker ps` : le conteneur Caddy du socle tourne et
   l'API est à la bonne version. **Depuis le PC** : l'application, les autres
   sites du serveur et la page de connexion répondent 200.

   ```bash
   curl -s -o /dev/null -m 20 -w '%{http_code}\n' https://<adresse du site>
   ```

6. **Trace** : version et date dans la ligne `**Status:**` du ticket livré.

## Pièges

- **Connexions limitées par le pare-feu** : plus de 6 connexions SSH en
  30 secondes bloquent un moment l'adresse appelante. Regrouper les commandes en
  une connexion, et espacer deux relectures d'au moins 60 secondes.
- **Connexion silencieuse coupée après dix minutes** : un traitement plus long
  se lance détaché (`setsid nohup … < /dev/null &`), dans une connexion qui se
  termine aussitôt. `nohup` seul ne suffit pas : un traitement a été tué ainsi le
  08.12.2026, et les API sont restées arrêtées plus de deux heures.
- **`ssh.exe` de Windows**, même depuis Git Bash : la clé est dans l'agent SSH de
  Windows, que le `ssh` de Git Bash ne voit pas (« Permission denied »).
- **`curl` depuis le serveur vers sa propre adresse publique échoue toujours** :
  cela ne dit rien de l'état du site.
- **Caddy arrêté** : l'API est « healthy » et tous les sites sont injoignables
  (12.12.2026, environ 8 heures). D'où le contrôle depuis le PC.
- **Contexte Docker `vps`** : resté actif, il envoie les commandes `docker`
  locales vers la production. `docker context show` doit répondre `desktop-linux`.
