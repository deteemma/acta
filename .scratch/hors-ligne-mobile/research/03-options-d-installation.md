# Recherche : options pour installer ACTA mobile sans Expo Go

- **Ticket** : `.scratch/hors-ligne-mobile/issues/03-options-d-installation.md`
- **Date de la recherche** : 04.12.2026
- **Version d'Expo** : SDK 58 (`expo ~58.0.19`, React Native 0.88, React 19.3.0, d'après `mobile/package.json`)
- **Sources** : documentation Expo (versionnée v58 et pages générales), documentation Google Play / Android, documentation Apple. Chaque fait porte son URL. Les prix sont ceux affichés le 04.12.2026.

> Remarque de vocabulaire : l'index de la documentation Expo indique que « EAS Build, EAS Update, EAS Submit […] sont désormais Expo Build, Expo Update, Expo Submit » ; « les services n'ont pas changé, et les commandes `eas` et le fichier **eas.json** gardent leur nom » ([llms.txt](https://docs.expo.dev/llms.txt)). Cette note dit « EAS » comme le ticket.

## Ce que dit le dépôt aujourd'hui (constat, pas de source externe)

- `mobile/app.json` ne contient ni `android.package` ni `ios.bundleIdentifier`, ni `expo-updates`, ni `expo-dev-client`. Il n'y a pas de `mobile/eas.json`.
- `mobile/src/config.ts` lit **deux** variables gravées à la construction : `EXPO_PUBLIC_API_URL` (adresse du serveur) et `EXPO_PUBLIC_HORS_LIGNE` (mode hors ligne).
- L'adresse PowerSync **n'est pas** une variable de construction : `App.tsx` la reçoit du serveur (`config.powersyncUrl`, renvoyée par `GET /api/config`). Seule l'adresse du serveur est donc figée dans l'application.
- `.gitignore` (racine) exclut `.env` : `mobile/.env` n'est pas versionné (point important pour EAS Build, voir §5).

## Configuration minimale fixée par le SDK 58

Source : [docs.expo.dev/versions/v58.0.0](https://docs.expo.dev/versions/v58.0.0/)

| Élément | Valeur |
|---|---|
| Android minimum | 7+ |
| iOS minimum | 16.4+ |
| Xcode | 26.4+ |
| Node.js minimum | 22.13.x |
| `compileSdkVersion` / `targetSdkVersion` | 37 / 36 |

---

## 1. Android

### 1.a Construire localement (`npx expo run:android`, `expo prebuild` + Gradle)

- **Ce que fait la commande** : `npx expo run:android` « compile et installe le binaire natif sur l'appareil ou l'émulateur », puis démarre Metro ; elle lance d'abord `npx expo prebuild` si les dossiers natifs n'existent pas ; une construction de débogage inclut l'interface et les outils d'`expo-dev-client` ([local-app-development](https://docs.expo.dev/guides/local-app-development.md)).
- **Pas de compte Expo** pour la construction locale d'un *development build* ([development-builds/introduction](https://docs.expo.dev/develop/development-builds/introduction.md)).
- **Windows est pris en charge** pour Android : JDK 17 (`choco install -y microsoft-openjdk17`), Android Studio, variable `ANDROID_HOME` (SDK par défaut dans `%LOCALAPPDATA%\Android\Sdk`), `platform-tools` dans le `Path` ([android-studio-emulator](https://docs.expo.dev/workflow/android-studio-emulator.md)).
- **Version « release » locale** : `--variant release` produit une construction de production, mais « ces constructions ne sont pas signées et ne peuvent pas être soumises aux magasins » ([local-app-development](https://docs.expo.dev/guides/local-app-development.md)).
- **Version signée locale** : il faut une clé d'envoi créée avec `keytool`, puis `./gradlew app:bundleRelease`, qui produit un `app-release.aab` ([local-app-production](https://docs.expo.dev/guides/local-app-production.md)). La page ne décrit que l'AAB (pour Google Play), pas l'APK.
- **`eas build --local`** (la chaîne EAS sur sa propre machine) : **Windows n'est pas pris en charge** (« macOS et Linux sont pris en charge », WSL possible mais non testé) ; exige quand même `eas login` ou `EXPO_TOKEN` ([local-builds](https://docs.expo.dev/build-reference/local-builds.md)).
- **Règle du dépôt** : les dossiers `android/` et `ios/` sont générés (Continuous Native Generation) ; on ne les modifie pas à la main (`mobile/AGENTS.md`).

### 1.b EAS Build (service en ligne d'Expo)

- **Compte** : « disponible pour toute personne ayant un compte Expo » ; un compte Google Play n'est nécessaire que pour distribuer sur Google Play ; EAS peut générer la clé de signature Android, « conservée de manière sécurisée sur les serveurs d'Expo » ([build/setup](https://docs.expo.dev/build/setup.md)).
- **Format** : AAB par défaut, non installable directement ; pour un APK, `android.buildType: "apk"` dans un profil d'`eas.json` ([build-reference/apk](https://docs.expo.dev/build-reference/apk.md)) ; avec `"distribution": "internal"`, la commande Gradle par défaut produit un APK ([internal-distribution](https://docs.expo.dev/build/internal-distribution.md)).
- **Offre gratuite** (affichée le 04.12.2026 sur [expo.dev/pricing](https://expo.dev/pricing)) :
  - « jusqu'à 15 constructions Android et 15 constructions iOS » ; file d'attente basse priorité ; « délai maximal de 45 minutes » par construction ;
  - EAS Update : « 1 000 MAU » (utilisateurs actifs par mois), 100 GiB de bande passante, 20 GiB de stockage.
  - La page des offres précise que ces limites « se réinitialisent chaque mois » et qu'un compte gratuit ne peut pas générer de dépassement payant ([billing/plans](https://docs.expo.dev/billing/plans.md), modifiée le 02.11.2026).
- **Offre Starter** : 19 $ par mois, dont 45 $ de crédit de construction prioritaire, 3 000 MAU EAS Update ([expo.dev/pricing](https://expo.dev/pricing)).
- **Prix à l'unité** (au-delà du crédit) : Android 1 $ (moyen) / 2 $ (grand) ; iOS 2 $ / 4 $ par construction ([expo.dev/pricing](https://expo.dev/pricing)).

### 1.c Distribution interne (lien ou fichier APK)

- EAS fournit « une URL qui permet d'installer l'application directement sur l'appareil » ; l'URL est ouverte à quiconque a le lien, sauf si l'on désactive « Unauthenticated access to internal builds » ([internal-distribution](https://docs.expo.dev/build/internal-distribution.md)).
- Pour Android, il faut un APK ([internal-distribution](https://docs.expo.dev/build/internal-distribution.md)). Installation : ouvrir l'URL de l'APK sur le téléphone, ou `adb install chemin/vers/fichier.apk` depuis un PC ([build-reference/apk](https://docs.expo.dev/build-reference/apk.md)).
- Un APK construit localement peut aussi être déposé sur le VPS et téléchargé depuis le téléphone (pas de source qui l'interdise ; c'est le cas « installation hors magasin » ci-dessous).

### 1.d Google Play (test interne)

- **Compte développeur** : « frais d'inscription unique de 25 $ US » ; vérification d'identité, Google peut exiger une pièce d'identité et une carte de crédit au nom légal ; comptes « personnel » ou « organisation » ([support Play 6112435](https://support.google.com/googleplay/android-developer/answer/6112435?hl=en)). Un compte organisation exige un numéro D-U-N-S, gratuit mais qui peut prendre jusqu'à 28 jours ([FAQ vérification Android](https://developer.android.com/developer-verification/guides/faq)).
- **Test interne** : jusqu'à 100 testeurs par application, ajoutés par liste d'adresses e-mail puis lien d'invitation ; pas forcément soumis aux examens habituels ; les mises à jour arrivent en quelques minutes, le premier envoi peut prendre plusieurs heures ([support Play 9845334](https://support.google.com/googleplay/android-developer/answer/9845334?hl=en)).
- **Comptes personnels créés après le 13.11.2023** : un test fermé avec « au moins 12 testeurs inscrits sans interruption pendant au moins 14 jours » est exigé **avant la production** ; le test interne n'est pas soumis à cette exigence ([support Play 14151465](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en)).

### 1.e Installation hors magasin et vérification des développeurs Android (point nouveau)

Source principale : [developer.android.com/developer-verification/guides](https://developer.android.com/developer-verification/guides) et sa [FAQ](https://developer.android.com/developer-verification/guides/faq).

- Android exige désormais que toute application installée sur un appareil Android certifié soit enregistrée par un développeur vérifié, **quelle que soit la source du téléchargement**.
- **Calendrier** : appliqué depuis le **30.09.2026** au Brésil, en Indonésie, à Singapour et en Thaïlande, et seulement pour certains magasins ; **extension mondiale prévue en 2027**. Pour l'instant, un APK installé hors magasin ailleurs n'est pas concerné (FAQ, mise à jour du 15.07.2026).
- **Trois voies** :
  - *Full distribution* : identité vérifiée, distribution libre ; 25 $ dans l'Android Developer Console (gratuit si l'on a déjà un compte Play Console, qui sert aussi pour les applications hors Play) ;
  - *Limited distribution* : sans pièce d'identité ni frais, **jusqu'à 50 appareils**, l'utilisateur accepte une invitation (FAQ, mise à jour du 30.11.2026) ;
  - application non enregistrée : l'utilisateur active une fois un « parcours avancé » (mode développeur, redémarrage, **attente d'un jour**, puis confirmation biométrique) et voit un avertissement à chaque installation.
- **ADB reste libre** : une installation par `adb` depuis un PC ne demande aucune vérification et n'a pas d'attente (FAQ).
- **Clé de signature** : l'enregistrement relie le nom de paquet à l'empreinte SHA-256 de la clé de signature ; une clé perdue empêche l'enregistrement ([android-developer-console](https://developer.android.com/developer-verification/guides/android-developer-console), [FAQ](https://developer.android.com/developer-verification/guides/faq)). Une seule clé doit donc être choisie et conservée (la clé de débogage d'un PC ne convient pas).

## 2. iPhone

- **Compte Apple Developer payant obligatoire** pour toute installation durable :
  - Programme : « 99 USD par année d'adhésion, ou en monnaie locale » ([programs/whats-included](https://developer.apple.com/programs/whats-included/)).
  - Sans adhésion (« Personal Team » dans Xcode) : 3 appareils, profils et applications qui **expirent au bout de 7 jours**, il faut reconstruire et réinstaller ([compare-memberships](https://developer.apple.com/support/compare-memberships/)) ; cela suppose Xcode, donc un Mac.
- **Distribution interne (ad hoc)** : exige un compte payant ; les iPhone doivent être **enregistrés** dans le compte (`eas device:create`, lien ouvert sur l'iPhone pour installer un profil), puis l'application doit être reconstruite ; limite de **100 iPhone par année d'adhésion**, un appareil désactivé compte toujours ([internal-distribution](https://docs.expo.dev/build/internal-distribution.md), [devices-overview](https://developer.apple.com/help/account/devices/devices-overview/), [ios-development-build-for-devices](https://docs.expo.dev/tutorial/eas/ios-development-build-for-devices.md)). Ajouter un iPhone après coup impose une nouvelle construction, ou `eas build:resign` ([share-with-your-team](https://docs.expo.dev/develop/development-builds/share-with-your-team.md)).
- **Mode développeur** : un *development build* ne s'installe qu'avec le mode développeur activé (iOS 16 et plus) ([ios-development-build-for-devices](https://docs.expo.dev/tutorial/eas/ios-development-build-for-devices.md), [share-with-your-team](https://docs.expo.dev/develop/development-builds/share-with-your-team.md)).
- **Distribution d'entreprise** : nombre d'appareils illimité, mais il faut le programme Apple Developer Enterprise ([internal-distribution](https://docs.expo.dev/build/internal-distribution.md)), réservé aux organisations qui distribuent à leurs employés par un système interne ou une gestion des appareils (MDM) ([compare-memberships](https://developer.apple.com/support/compare-memberships/)).
- **TestFlight** : jusqu'à 100 testeurs internes (membres de l'équipe avec un rôle dans le compte) et 10 000 testeurs externes ; pour les externes, la première version passe par l'examen d'Apple ; les testeurs installent via l'application TestFlight ([developer.apple.com/testflight](https://developer.apple.com/testflight/)). `eas submit` exige un compte Apple payant et un `ios.bundleIdentifier` ([submit/ios](https://docs.expo.dev/submit/ios.md)).
- **Sans Mac** :
  - **possible** : construire dans le nuage avec EAS Build (EAS gère les certificats en se connectant au compte Apple, [build/setup](https://docs.expo.dev/build/setup.md)) et envoyer vers TestFlight : « Expo Submit fonctionne sous macOS, Linux et Windows, vous n'avez donc pas besoin d'un Mac » ([submit/ios](https://docs.expo.dev/submit/ios.md)) ; tester sur un simulateur iOS hébergé par Expo ([work-without-a-mac](https://docs.expo.dev/eas/simulators/how-to/work-without-a-mac.md)) ;
  - **impossible** : `npx expo run:ios`, la construction iOS locale et `eas build --local` pour iOS (Xcode, et le simulateur iOS « ne fonctionne que sous macOS ») ([work-without-a-mac](https://docs.expo.dev/eas/simulators/how-to/work-without-a-mac.md), [local-app-production](https://docs.expo.dev/guides/local-app-production.md), [local-builds](https://docs.expo.dev/build-reference/local-builds.md)). Pour l'équipe : **iPhone = EAS Build obligatoire + 99 $/an**.

## 3. Mises à jour

- **EAS Update** met à jour « les parties non natives (JS, styles, images) » sans réinstaller ; il exige la bibliothèque `expo-updates` **incluse dans une construction** ; les changements de code natif, de dépendances natives, de permissions ou de version du SDK ne passent pas par une mise à jour ([eas-update/introduction](https://docs.expo.dev/eas-update/introduction.md)).
- **Compatibilité** : une mise à jour ne va qu'aux constructions dont la « runtime version » correspond. Politiques : chaîne manuelle, `appVersion`, `nativeVersion`, `fingerprint` (calculée automatiquement, y compris après une montée de SDK ou l'ajout de code natif) ([expo-updates v58](https://docs.expo.dev/versions/v58.0.0/sdk/updates/), [runtime-versions](https://docs.expo.dev/eas-update/runtime-versions.md)).
- **Moment d'application** : par défaut (`ON_LOAD`), l'application vérifie au lancement, télécharge et « applique la mise à jour au prochain redémarrage » ([expo-updates v58](https://docs.expo.dev/versions/v58.0.0/sdk/updates/)).
- **Coût** : gratuit jusqu'à 1 000 MAU ; un MAU = une installation qui compte une fois par mois, quel que soit le nombre de mises à jour téléchargées ([expo.dev/pricing](https://expo.dev/pricing), [usage-based-pricing](https://docs.expo.dev/billing/usage-based-pricing.md)).
- **Auto-hébergement possible** : `expo-updates` fonctionne avec un serveur personnel qui implémente le protocole Expo Updates ; Expo publie un exemple, [custom-expo-updates-server](https://github.com/expo/custom-expo-updates-server) ([expo-updates v58](https://docs.expo.dev/versions/v58.0.0/sdk/updates/)). Cela pourrait tourner sur le VPS, au prix d'un service de plus à maintenir.
- **Règles des magasins** : les mises à jour doivent respecter les règles de l'App Store et de Google Play ([eas-update/introduction](https://docs.expo.dev/eas-update/introduction.md)).
- **Imposent une nouvelle installation** : ajout ou mise à jour d'un module natif (PowerSync, op-sqlite…), modification d'`app.json`, montée de SDK ([development-builds/introduction](https://docs.expo.dev/develop/development-builds/introduction.md)), et, côté Android, toute installation d'un APK hors magasin (sauf magasin ou EAS Update). Une application non enregistrée ne pourra plus être mise à jour hors ADB si le parcours avancé est désactivé ([FAQ vérification Android](https://developer.android.com/developer-verification/guides/faq)).
- **Point ouvert** : aucune des pages lues ne dit explicitement qu'EAS Update fonctionne avec un APK hors magasin ; rien ne l'interdit non plus (l'application interroge le service à chaque lancement). À vérifier à l'essai.

## 4. Développement : comment la responsable validerait

- **Development build** = « votre propre version d'Expo Go », avec `expo-dev-client` et un écran de lancement pour choisir le serveur de développement. Installé une fois ; ensuite, les changements JavaScript/TypeScript ne demandent pas de reconstruction, `npx expo start` suffit ; une nouvelle construction est nécessaire après un module natif, un changement d'`app.json` ou une montée de SDK ([development-builds/introduction](https://docs.expo.dev/develop/development-builds/introduction.md)).
- **Deux façons de le produire** :
  - localement sur le PC Windows : `npx expo run:android` (Android Studio + JDK 17), sans compte ([development-builds/introduction](https://docs.expo.dev/develop/development-builds/introduction.md), [android-studio-emulator](https://docs.expo.dev/workflow/android-studio-emulator.md)) ;
  - dans le nuage : `eas build --profile development`, avec un compte Expo ; le collègue reçoit un lien de téléchargement ou utilise `eas build:run` ([share-with-your-team](https://docs.expo.dev/develop/development-builds/share-with-your-team.md)).
- **Liaison avec Metro** : par le réseau local, ou par `npx expo start --tunnel` quand le réseau bloque la connexion ([development-workflows](https://docs.expo.dev/develop/development-builds/development-workflows.md)). Le README rappelle que le téléphone doit aussi joindre l'adresse du serveur ACTA (`*.localhost` n'est joignable que depuis le PC).
- **Sans Metro** : avec `expo-dev-client` et `expo-updates`, un development build peut charger une mise à jour publiée sur EAS Update depuis le panneau « Extensions » ou par un code QR ([development-workflows](https://docs.expo.dev/develop/development-builds/development-workflows.md)). Cela permettrait de valider un ticket sans que le PC de développement tourne, mais dépend d'EAS Update.
- **Différence avec aujourd'hui** : la routine « ouvrir Expo Go, scanner le code QR » devient « ouvrir l'application ACTA de développement, choisir le serveur ». L'application de développement est à réinstaller à chaque changement natif.

## 5. Configuration : adresses figées à la construction

- **`EXPO_PUBLIC_*`** : chargées depuis `.env` par Expo CLI ; `process.env.EXPO_PUBLIC_API_URL` est **remplacé par sa valeur dans le paquet JavaScript** ; visibles en clair dans l'application compilée, donc rien de secret ; chaque variable doit être lue par `process.env.NOM` (pas de déstructuration) ([guides/environment-variables](https://docs.expo.dev/guides/environment-variables.md)). Le code actuel (`mobile/src/config.ts`) respecte cette forme.
- **Construction locale** : `mobile/.env` est lu au moment de l'assemblage ([guides/environment-variables](https://docs.expo.dev/guides/environment-variables.md), [without-eas](https://docs.expo.dev/eas/environment-variables/without-eas.md)).
- **EAS Build** : utilise les fichiers `.env` envoyés avec la construction, ou les variables d'environnement d'EAS (`development`, `preview`, `production`) choisies par le champ `environment` du profil d'`eas.json` ([guides/environment-variables](https://docs.expo.dev/guides/environment-variables.md), [eas/environment-variables/usage](https://docs.expo.dev/eas/environment-variables/usage.md)). Un `.env` ne doit pas figurer dans `.gitignore` ou `.easignore` pour être pris en compte ([without-eas](https://docs.expo.dev/eas/environment-variables/without-eas.md)), et les constructions distantes n'ont souvent pas accès aux `.env` ignorés par git ([FAQ](https://docs.expo.dev/eas/environment-variables/faq.md)). **Or `.env` est dans le `.gitignore` racine du dépôt** : avec EAS Build, il faudrait déclarer `EXPO_PUBLIC_API_URL` dans les variables d'EAS ou dans `eas.json`.
- **EAS Update (SDK 55 et plus, donc SDK 58)** : l'option `--environment` est **obligatoire** pour `eas update`, et la mise à jour **ignore les `.env`** du projet ; elle prend les variables de l'environnement EAS ([eas/environment-variables/usage](https://docs.expo.dev/eas/environment-variables/usage.md)). Comme la valeur est gravée dans le paquet JavaScript, une mise à jour publiée avec une autre adresse changerait l'adresse du serveur dans l'application (déduction : le remplacement se fait à l'assemblage du paquet, que publie la mise à jour).
- **Conséquence pour ACTA** : une application construite vise **un seul serveur** (celui de `EXPO_PUBLIC_API_URL`). Une installation ACTA par client demanderait une construction par serveur, ou une évolution (saisir l'adresse dans l'application). L'adresse PowerSync, elle, vient déjà du serveur (`/api/config`) et ne demande rien à la construction.

---

## Tableau comparatif

| Option | Coût affiché (04.12.2026) | Compte nécessaire | Effort pour la responsable (Windows, sans Mac) | Mises à jour |
|---|---|---|---|---|
| **Android – APK local** (`expo run:android` / Gradle) | 0 | aucun (compte Google pour vérification Android dès 2027) | élevé à l'installation : Android Studio, JDK 17, `ANDROID_HOME` ; puis une commande. Clé de signature à créer et conserver | réinstaller l'APK (fichier sur le VPS ou `adb`) ; EAS Update ou serveur maison possibles si `expo-updates` |
| **Android – EAS Build + lien interne** | gratuit : 15 constructions Android/mois, file lente, 45 min max ; sinon 19 $/mois ou 1–2 $ par construction | compte Expo | faible : `eas build`, lien à ouvrir sur le téléphone ; clé gardée par Expo | lien vers le nouvel APK ; EAS Update gratuit jusqu'à 1 000 MAU |
| **Android – Google Play, test interne** | 25 $ une fois (+ construction EAS ou locale en AAB) | compte Play Console (identité vérifiée) ; D-U-N-S si organisation | moyen : fiche Play Console, liste de 100 testeurs max | automatique par le Play Store ; EAS Update en plus possible |
| **Android – hors magasin après 2027** | 0 (*limited*, ≤ 50 appareils) ou 25 $ (*full*) | Android Developer Console ou Play Console | enregistrement du paquet et de la clé ; sinon parcours avancé (attente d'un jour) chez chaque BA | idem APK |
| **iPhone – ad hoc par EAS** | 99 $/an Apple + EAS (gratuit : 15 constructions iOS/mois) | Apple Developer payant + compte Expo | moyen : enregistrer chaque iPhone (max 100/an), reconstruire à chaque nouvel iPhone, mode développeur pour le *development build* | nouvelle construction ad hoc ; EAS Update |
| **iPhone – TestFlight par EAS** | 99 $/an Apple + EAS | Apple Developer payant + compte Expo | moyen : `eas submit` depuis Windows ; examen Apple pour les testeurs externes | nouvelle version TestFlight ; EAS Update |
| **iPhone – sans compte payant** | 0 | compte Apple gratuit | **impossible sans Mac** (Xcode) ; profils de 7 jours, 3 appareils | — |
| **Development build** (validation) | 0 en local ; ou 1 construction EAS | aucun (local) ou Expo | une installation par changement natif ; ensuite Metro (réseau local ou tunnel) comme Expo Go | JS : à chaud par Metro ; natif : réinstaller |

## Points bloquants ou surprenants

1. **iPhone sans Mac** : seul chemin, EAS Build dans le nuage + compte Apple Developer à 99 $/an ; aucune construction iOS sur le PC Windows.
2. **Vérification des développeurs Android** : dès 2027 (date mondiale non fixée), un APK hors magasin non enregistré ne s'installera plus simplement sur les téléphones certifiés. Il faudra enregistrer le nom de paquet et la clé de signature (gratuit jusqu'à 50 appareils), passer par `adb`, ou imposer à chaque BA le parcours avancé avec un jour d'attente.
3. **`eas build --local` ne marche pas sous Windows** ; la construction locale passe par `npx expo run:android` / Gradle.
4. **`.env` ignoré par git** : EAS Build ne le verra pas ; il faudra déclarer `EXPO_PUBLIC_API_URL` dans EAS ou dans `eas.json`. Depuis le SDK 55, `eas update` ignore aussi les `.env` et exige `--environment`.
5. **Une construction = un serveur** : `EXPO_PUBLIC_API_URL` est gravée dans l'application.
6. **Google Play, compte personnel** : la production exige 12 testeurs pendant 14 jours ; le test interne (100 testeurs) n'est pas concerné.
7. `app.json` n'a pas encore d'identifiant de paquet (`android.package`, `ios.bundleIdentifier`) ; il deviendra définitif dès le premier enregistrement (Play, vérification Android, Apple).

## Questions pour le ticket 04 (non tranchées ici)

- Android seul ou Android et iPhone pour le premier lot (l'iPhone impose 99 $/an et EAS).
- Qui détient la clé de signature Android (EAS ou un fichier conservé par l'équipe) et sous quel compte (personnel, organisation).
- Mises à jour : EAS Update (service Expo, gratuit jusqu'à 1 000 MAU) ou serveur `expo-updates` sur le VPS, ou simple réinstallation.
- Une application par serveur client, ou une adresse saisie dans l'application (règle à décider par la responsable).
