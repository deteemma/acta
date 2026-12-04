# Options pour installer ACTA mobile sans Expo Go

Type: research
Status: resolved
Label: wayfinder:research

## Question

Le hors-ligne exige un module natif (PowerSync) : ACTA mobile ne pourra plus tourner dans Expo Go. Avec la version d'Expo de `mobile/package.json` (SDK 58), quelles sont les façons de mettre l'application sur un téléphone ? Établir pour chacune ce qu'elle demande et ce qu'elle coûte :

1. **Android** : APK construit localement (`npx expo run:android`, `expo prebuild` + Gradle) ; EAS Build (offre gratuite, limites, compte nécessaire) ; distribution interne (lien, fichier APK), Google Play (test interne, compte développeur) ; installation hors magasin sur le téléphone.
2. **iPhone** : ce qu'exige l'installation (compte Apple Developer, TestFlight, distribution ad hoc), et ce qui est impossible sans Mac.
3. **Mises à jour** : EAS Update (mises à jour sans réinstaller) ; ce qui impose une nouvelle installation.
4. **Développement** : comment la responsable, qui teste aujourd'hui dans Expo Go, ferait ses validations (*development build* installé une fois, puis Metro).
5. **Configuration** : comment l'adresse du serveur et l'adresse PowerSync sont fixées dans une application construite (variables `EXPO_PUBLIC_*` au moment de la construction).

Partir de la documentation versionnée d'Expo (voir `mobile/AGENTS.md`), pas de la mémoire.

## Réponse

Recherche du 04.12.2026 sur Expo SDK 58. La note complète, avec ses sources et un tableau comparatif, se trouve sur la branche jetable `research/options-installation-mobile`, fichier `.scratch/hors-ligne-mobile/research/03-options-d-installation.md`.

- **Android en local** : `npx expo run:android` fonctionne sous Windows (Android Studio, JDK 17), sans compte Expo. `eas build --local` ne fonctionne pas sous Windows.
- **EAS Build** : l'offre gratuite propose jusqu'à 15 constructions Android et 15 iOS, en file lente. Au-delà, 19 $ par mois, ou 1 à 2 $ par construction. La distribution interne donne un lien d'installation de l'APK.
- **Google Play** : 25 $ une fois. Le test interne accepte jusqu'à 100 testeurs. Pour un compte personnel, la production exige d'abord un test fermé avec 12 testeurs pendant 14 jours.
- **iPhone** : compte Apple Developer obligatoire, à 99 $ par an. Sans Mac, il faut passer par EAS Build. Distribution par TestFlight, ou en ad hoc avec 100 iPhone enregistrés au plus.
- **Mises à jour** : EAS Update change le JavaScript sans réinstaller. Elle est gratuite jusqu'à 1 000 utilisateurs actifs par mois et peut aussi être hébergée sur le VPS. Un module natif ou une montée de SDK impose une réinstallation. Son fonctionnement avec un APK installé hors magasin reste à essayer.
- **Validations de la responsable** : un *development build* s'installe une fois, puis Metro suffit, comme dans Expo Go.
- **Configuration** : l'adresse de l'API est fixée dans l'application au moment de la construction. Une construction vise donc un seul serveur. L'adresse PowerSync, elle, vient déjà du serveur (`/api/config`).
- **Points à surveiller** :
  - Google étend en 2027, à tous les pays, la vérification des développeurs pour les APK installés hors magasin. Il faudra enregistrer le paquet et la clé de signature ; une clé perdue empêche cet enregistrement.
  - `app.json` n'a pas encore d'identifiant de paquet.
  - Le `.env` du mobile n'est pas vu par EAS.
