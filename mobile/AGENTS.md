This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Lancer le mobile sur le téléphone (application de développement)

ACTA n'utilise ni EAS ni compte Expo (HL30) : tout se construit sur le poste
Windows. Expo Go ne sert plus (la connexion n'y revient pas dans l'application,
ticket 18 du hors-ligne mobile). On essaie et on valide dans l'application de
développement « ACTA dev » (`fr.socle_eagtasq.acta_mobile.dev`, schéma
`acta://`), qui charge le code depuis le serveur de développement du PC.
Sans `APP_VARIANT=production`, `app.config.ts` produit cette application ;
avec, l'APK des BA « ACTA » (`fr.socle_eagtasq.acta_mobile`, HL32).
L'APK des BA se construit seulement par `bash scripts/construire-apk.sh <version>`
(signature, numéro gravé, serveur de production) et se publie par
`scripts/publier-apk.sh` : `INSTALL.md` § 9. Il régénère `android/` pour l'APK ;
avant de reconstruire « ACTA dev », relancer `npx expo prebuild --platform android --clean`.

Outils du poste (déjà installés le 04.12.2026, variables d'utilisateur) :
JDK 17 Microsoft (`JAVA_HOME`), SDK Android en ligne de commande sans Android
Studio (`ANDROID_HOME` = `%LOCALAPPDATA%\Android\Sdk`, `platform-tools` et
`cmdline-tools\latest\bin` dans le `Path`), `android.cmakeVersion=3.31.6` dans
`%USERPROFILE%\.gradle\gradle.properties` (chemins longs). Les versions de
plateforme, d'outils de construction et de NDK sont celles de
`node_modules/react-native/gradle/libs.versions.toml` ; après une montée de
SDK Expo, installer les nouvelles avec `sdkmanager "build-tools/<v>"` (forme
avec `/` : le `;` casse le script `.bat`).

Construire et installer « ACTA dev » (déjà installée sur le téléphone de la
responsable, un OPPO Reno6 Pro 5G, le 04.12.2026 ; à refaire seulement après
un ajout de module natif ou un changement de `app.config.ts`/`app.json`, pas
pour un changement de code JavaScript) :

1. `cd mobile && npx expo prebuild --platform android --clean` si la
   configuration native a changé (`android/` est généré et ignoré par git).
2. Construire, avec `JAVA_HOME` et `ANDROID_HOME` posés (25 min la première
   fois, quelques minutes ensuite ; à lancer en arrière-plan) :
   `cd mobile/android && ./gradlew assembleDebug --console=plain` ; l'APK
   sort dans `mobile/android/app/build/outputs/apk/debug/app-debug.apk`.
3. Installer, voie qui a fonctionné (sans débogage USB) : la responsable
   branche le téléphone en USB, mode « Transfert de fichiers » (pas
   « Partage de connexion USB »). L'agent copie l'APK dans « Download »
   (outil PowerShell) :
   `& scripts\copier-apk-telephone.ps1 -Apk mobile\android\app\build\outputs\apk\debug\app-debug.apk`
   (il arrive sous le nom `acta-dev.apk`, et le script attend la fin de la copie).
   La responsable ouvre « Gestionnaire de fichiers » > Download >
   `acta-dev.apk`, autorise l'installation de cette source, installe.
   Autre voie, si le « Débogage USB » est actif (`adb devices` montre le
   téléphone en `device`) : `pnpm --filter mobile android`
   (`expo run:android`) construit, installe et démarre le serveur. Sur le
   téléphone de la responsable, le débogage USB n'a pas pu être activé.

Au quotidien : `pnpm dev:mobile` (lancé par l'agent en arrière-plan), puis la
responsable ouvre « ACTA dev », qui propose le serveur du PC
`http://<adresse du PC sur le Wi-Fi>:8081` (192.168.1.167 le 04.12.2026, à
revérifier avec `ipconfig` ; même Wi-Fi ; sinon « Enter URL manually »).
`mobile/.env` choisit le serveur ACTA (`EXPO_PUBLIC_API_URL`). Les journaux
de l'application (avertissements, erreurs JavaScript) s'affichent dans la
sortie du serveur de développement.

## Essayer un APK sur l'émulateur

Le téléphone de la responsable n'a pas de débogage USB : aucun journal n'en
sort. L'émulateur du poste en donne un. `construire-apk.sh` y lance chaque APK
(`scripts/essayer-apk-emulateur.sh <apk> <paquet>`, utilisable seul) et
s'arrête si l'application se ferme ou écrit une erreur JavaScript. Pour un
arrêt constaté sur le téléphone : reproduire sur l'émulateur, puis lire
`adb -e logcat -d` (`FATAL\|ReactNativeJS`).

Émulateur `acta-essai`, créé le 06.12.2026 (à refaire sur un nouveau poste) :
`sdkmanager "emulator" "system-images/android-36/google_apis/x86_64"`, puis
`avdmanager create avd -n acta-essai -k "system-images;android-36;google_apis;x86_64" -d pixel_6`.
Lancer `adb` et l'émulateur depuis la racine du dépôt, jamais depuis
`mobile/android/` : ils verrouilleraient ce dossier, que `prebuild --clean` efface.

## Building with EAS

Pas utilisé dans ACTA (aucun compte Expo, HL30) : tout se construit sur le poste, voir la section précédente.

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: in ACTA, rebuild and reinstall « ACTA dev » locally (section « Lancer le mobile sur le téléphone »), never with EAS.
- Tout écran avec un champ texte s'affiche dans `SheetModal` (`mobile/src/ui.tsx`) : l'écran est bord à bord, Android ne réduit donc plus la fenêtre sous le clavier, et seul `SheetModal` le fait. Un nouveau champ s'essaie clavier ouvert, sur l'émulateur ou le téléphone, avant la remise.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md
