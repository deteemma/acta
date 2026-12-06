# 17: APK, version et publication

**What to build:** ACTA mobile devient un APK Android signé, qui vise le serveur de production et affiche son numéro de version. Le mobile signale sans bloquer qu'une version plus récente est publiée. L'APK se télécharge à une adresse publique du serveur. `INSTALL.md` et le nouveau guide des BA expliquent l'ensemble, et la version est déployée.

**Blocked by:** 16 — Pastille, feuille « Synchronisation » et déconnexion

**Status:** done (validé par la responsable fonctionnelle le 06.12.2026)

Règles : [spécification](../spec.md) HL29 à HL34, « Documentation à écrire » ; [ADR-0031](../../../docs/adr/0031-numero-de-version-du-mobile.md) ; [ticket 04](04-distribution-de-l-application.md).

- [x] Configuration de l'application :
  - identifiant de paquet `fr.socle_eagtasq.acta_mobile` (HL32) : l'APK se construit avec `APP_VARIANT=production` (`mobile/app.config.ts`) ; sans elle, on obtient l'application de développement « ACTA dev », `….acta_mobile.dev` (ticket 19) ; la construction de l'APK doit vérifier l'identifiant obtenu et s'arrêter s'il finit par `.dev` ;
  - « version local » (ADR-0031, décision 2) : Expo Go ne sert plus ; c'est « ACTA dev » qui affiche « version local » (ne pas la détecter par l'environnement Expo Go) ;
  - adresse du serveur de production ;
  - numéro de version gravé à la construction (ADR-0031, décision 1).
- [x] APK construit sur le poste Windows, sans compte Expo ni EAS (HL30). La clé de signature est créée hors du dépôt.
- [x] Étape humaine : la responsable sauvegarde la clé dans son gestionnaire de mots de passe (HL32). L'agent lui donne la marche à suivre. (Fait le 06.12.2026.)
- [x] Sur le serveur, l'APK et son numéro sont déposés dans un dossier hors de l'image, conservé d'un déploiement à l'autre. Ils sont servis à `https://<serveur ACTA>/mobile/acta.apk` (HL30, ADR-0031, décision 4).
- [x] « Une nouvelle version d'ACTA est disponible ({v}). » avec « Télécharger » :
  - le message s'affiche en bas de l'écran, au-dessus de « + Action », et dans la feuille « Synchronisation » ;
  - seulement si le numéro publié est plus élevé que celui de l'application (HL33) ;
  - pas de comparaison sans réseau, en « version local », ni si aucun APK n'est publié.
- [x] « version x » aussi en bas de l'écran de connexion (ADR-0031, décision 3).
- [x] Réinstallation par-dessus une version précédente : la copie et les créations en attente sont conservées (HL31). À vérifier sur un téléphone. (Copie et connexion conservées sur quatre réinstallations le 06.12.2026 ; avec une création en attente, à vérifier à la prochaine version du mobile.)
- [x] `INSTALL.md` : construire et déposer l'APK pour une version qui change le mobile, et garder la clé de signature, avec la conséquence d'une clé perdue.
- [x] `docs/guide-mobile.md` (nouveau, en français, pour les BA) : les cinq points de la spécification.
- [x] La responsable valide l'APK installé sur un téléphone Android avant le déploiement (HL34). Version déployée par `deployer.sh`, et APK publié sous le même numéro.

## Commentaires

### 05.12.2026 — Décision de la responsable fonctionnelle

- **Compteur de la pastille** : une nouvelle version compte 1, en plus des créations en attente et des refus non lus (2 créations en attente et une nouvelle version donnent 3).

### 05.12.2026 — Réalisation

- Règles dans `shared/` : `newMobileVersion` (`mobile-release.ts`) et `syncIndicator` (`sync-indicator.ts`), avec leurs tests.
- `/mobile/acta.apk` : route publique de l'API (`main.ts`), qui lit `acta.apk` dans le dossier `apk/` de l'installation à chaque demande ; sans APK, 404 « Aucun APK publié. ». Vérifié sur acta.localhost : fichier téléchargé identique, `latestApkVersion` lu.
- Construction : `scripts/construire-apk.sh <version>` (identifiant vérifié avant et après la construction, numéro gravé, serveur de production, signature contrôlée) ; publication : `scripts/publier-apk.sh` (identifiant et numéro relus dans l'APK, APK puis numéro). Code de version Android : X×10000 + Y×100 + Z.
- Clé de signature créée le 05.12.2026 dans `%USERPROFILE%\.acta-mobile\`. APK 1.6.0 construit (14 min 47 s), identifiant `fr.socle_eagtasq.acta_mobile`, serveur `https://acta.socle-eagtasq.fr`.

Points d'interprétation, à confirmer :
1. Le numéro du dernier APK publié est lu au serveur à l'ouverture de l'application (ou au premier retour du réseau), pas pendant qu'elle reste ouverte. Sans réseau, aucune annonce, même si une lecture précédente en avait trouvé une.
2. Le message en bas de l'écran ne se ferme pas : il reste tant que la nouvelle version n'est pas installée. Il n'apparaît que sur l'écran principal, pas sur l'écran de connexion.
3. « Télécharger » ouvre l'adresse de l'APK dans le navigateur du téléphone.
4. Numéro de la prochaine version : 1.6.0.
5. Pastille avec une nouvelle version seule : nuage, « En ligne » et compteur à 1 (le libellé est celui des autres cas en ligne).

### 05.12.2026 — Revue

Corrigé : aide de `publier-apk.sh`, hôte ssh refusé s'il commence par « - », chemins distants entre guillemets, message si `signature.properties` est incomplet, adresse de l'APK partagée (`LATEST_APK_PATH`, `shared/`), plus de serveur au choix pour l'APK (HL29). `INSTALL.md` : commande de copie sur le téléphone complète, durée, phrase sans source retirée. Guide : la feuille « Synchronisation » ne s'ouvre que si la pastille est affichée ; seules deux fonctions sont grisées hors ligne (HL24).

### 06.12.2026 — Arrêt au démarrage de l'APK

Le premier APK 1.6.0 s'arrêtait au démarrage sur le téléphone. Reproduit sur un émulateur Android du poste (AVD `acta-essai`) : la production 1.5.0 ne renvoie pas `latestApkVersion`, et `newMobileVersion` recevait `undefined`. Corrigé et testé (serveur antérieur : rien à annoncer, sans erreur) ; APK reconstruit, démarré sur l'émulateur sans erreur, copié sur le téléphone.

### 06.12.2026 — Marges du téléphone

Sur le téléphone (Android 16, bord à bord), l'en-tête passait sous la barre d'état et « + Action » sous la barre de navigation : `SafeAreaView` de React Native n'agit que sur iPhone. Remplacé par `react-native-safe-area-context` (module natif d'Expo) : écran principal, fenêtres plein écran, feuille « Synchronisation ». « ACTA dev » est à reconstruire.

### 06.12.2026 — Décision de la responsable fonctionnelle

- **Version une fois connecté** : la pastille est toujours affichée (« En ligne » sans compteur quand il n'y a rien à signaler), et ouvre la feuille « Synchronisation » avec « version x ». HL22 modifié en ce sens ; l'ADR-0031 (décision 3) est inchangé.

### 06.12.2026 — Validation, déploiement et publication

- Décisions de la responsable : version 1.6.0 ; serveur déployé avant la validation complète de l'APK (la production 1.5.0 n'avait pas l'API des tickets 12 à 16), l'APK n'étant publié qu'une fois validé.
- Clé de signature sauvegardée par la responsable dans son gestionnaire de mots de passe.
- 1.6.0 déployée en production (`deployer.sh`, migration 0056). APK validé sur le téléphone contre la production 1.6.0 : création hors ligne, relance sans réseau, envoi au retour du réseau, feuille « Synchronisation » et version.
- APK publié (`publier-apk.sh`) : `https://acta.socle-eagtasq.fr/mobile/acta.apk` identique à l'APK validé, `latestApkVersion` à 1.6.0.
- Non éprouvé sur téléphone : l'annonce d'une nouvelle version (couverte par les tests), à voir à la prochaine version du mobile.
- `react-native-safe-area-context` est un module natif : « ACTA dev » est à reconstruire avant la prochaine validation de ticket.
