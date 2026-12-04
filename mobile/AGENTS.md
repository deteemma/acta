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

Outils du poste (déjà installés le 04.12.2026, variables d'utilisateur) :
JDK 17 Microsoft (`JAVA_HOME`), SDK Android en ligne de commande sans Android
Studio (`ANDROID_HOME` = `%LOCALAPPDATA%\Android\Sdk`, `platform-tools` et
`cmdline-tools\latest\bin` dans le `Path`), `android.cmakeVersion=3.31.6` dans
`%USERPROFILE%\.gradle\gradle.properties` (chemins longs). Les versions de
plateforme, d'outils de construction et de NDK sont celles de
`node_modules/react-native/gradle/libs.versions.toml` ; après une montée de
SDK Expo, installer les nouvelles avec `sdkmanager "build-tools/<v>"` (forme
avec `/` : le `;` casse le script `.bat`).

Construire et installer « ACTA dev » (une fois, puis à chaque ajout de module
natif ou changement de `app.config.ts`/`app.json`) :

1. Téléphone branché en USB, « Débogage USB » activé (voir ci-dessous) ;
   `adb devices` affiche l'appareil avec l'état `device`.
2. `cd mobile && npx expo prebuild --platform android --clean` si la
   configuration native a changé (`android/` est généré et ignoré par git).
3. `pnpm --filter mobile android` (`expo run:android`) : construit, installe
   sur le téléphone et démarre le serveur de développement.

Au quotidien : `pnpm dev:mobile`, puis ouvrir « ACTA dev » sur le téléphone,
qui trouve le serveur du PC sur le réseau Wi-Fi (même réseau ; sinon scanner
le QR code affiché). `mobile/.env` choisit le serveur ACTA (`EXPO_PUBLIC_API_URL`).

Étape de la responsable, une fois par téléphone : Paramètres > À propos du
téléphone > Informations sur le logiciel, toucher sept fois « Numéro de
version » ; puis Paramètres > Options pour les développeurs > « Débogage USB » ;
brancher le câble et accepter « Autoriser le débogage USB » pour ce PC.

Journaux du téléphone (diagnostic) : `adb logcat -d | tail -200`.

## Building with EAS

Not used in ACTA (no Expo account, HL30): build locally, see the section above.

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md
