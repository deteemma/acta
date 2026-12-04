# 17: APK, version et publication

**What to build:** ACTA mobile devient un APK Android signé, qui vise le serveur de production et affiche son numéro de version. Le mobile signale sans bloquer qu'une version plus récente est publiée. L'APK se télécharge à une adresse publique du serveur. `INSTALL.md` et le nouveau guide des BA expliquent l'ensemble, et la version est déployée.

**Blocked by:** 16 — Pastille, feuille « Synchronisation » et déconnexion

**Status:** ready-for-agent

Règles : [spécification](../spec.md) HL29 à HL34, « Documentation à écrire » ; [ADR-0031](../../../docs/adr/0031-numero-de-version-du-mobile.md) ; [ticket 04](04-distribution-de-l-application.md).

- [ ] Configuration de l'application :
  - identifiant de paquet `fr.socle_eagtasq.acta_mobile` (HL32) : l'APK se construit avec `APP_VARIANT=production` (`mobile/app.config.ts`) ; sans elle, on obtient l'application de développement « ACTA dev », `….acta_mobile.dev` (ticket 19) ; la construction de l'APK doit vérifier l'identifiant obtenu et s'arrêter s'il finit par `.dev` ;
  - « version local » (ADR-0031, décision 2) : Expo Go ne sert plus ; c'est « ACTA dev » qui affiche « version local » (ne pas la détecter par l'environnement Expo Go) ;
  - adresse du serveur de production ;
  - numéro de version gravé à la construction (ADR-0031, décision 1).
- [ ] APK construit sur le poste Windows, sans compte Expo ni EAS (HL30). La clé de signature est créée hors du dépôt.
- [ ] Étape humaine : la responsable sauvegarde la clé dans son gestionnaire de mots de passe (HL32). L'agent lui donne la marche à suivre.
- [ ] Sur le serveur, l'APK et son numéro sont déposés dans un dossier hors de l'image, conservé d'un déploiement à l'autre. Ils sont servis à `https://<serveur ACTA>/mobile/acta.apk` (HL30, ADR-0031, décision 4).
- [ ] « Une nouvelle version d'ACTA est disponible ({v}). » avec « Télécharger » :
  - le message s'affiche en bas de l'écran, au-dessus de « + Action », et dans la feuille « Synchronisation » ;
  - seulement si le numéro publié est plus élevé que celui de l'application (HL33) ;
  - pas de comparaison sans réseau, en « version local », ni si aucun APK n'est publié.
- [ ] « version x » aussi en bas de l'écran de connexion (ADR-0031, décision 3).
- [ ] Réinstallation par-dessus une version précédente : la copie et les créations en attente sont conservées (HL31). À vérifier sur un téléphone.
- [ ] `INSTALL.md` : construire et déposer l'APK pour une version qui change le mobile, et garder la clé de signature, avec la conséquence d'une clé perdue.
- [ ] `docs/guide-mobile.md` (nouveau, en français, pour les BA) : les cinq points de la spécification.
- [ ] La responsable valide l'APK installé sur un téléphone Android avant le déploiement (HL34). Version déployée par `deployer.sh`, et APK publié sous le même numéro.
