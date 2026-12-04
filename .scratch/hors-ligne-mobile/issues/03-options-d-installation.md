# Options pour installer ACTA mobile sans Expo Go

Type: research
Status: open
Label: wayfinder:research

## Question

Le hors-ligne exige un module natif (PowerSync) : ACTA mobile ne pourra plus tourner dans Expo Go. Avec la version d'Expo de `mobile/package.json` (SDK 58), quelles sont les façons de mettre l'application sur un téléphone ? Établir pour chacune ce qu'elle demande et ce qu'elle coûte :

1. **Android** : APK construit localement (`npx expo run:android`, `expo prebuild` + Gradle) ; EAS Build (offre gratuite, limites, compte nécessaire) ; distribution interne (lien, fichier APK), Google Play (test interne, compte développeur) ; installation hors magasin sur le téléphone.
2. **iPhone** : ce qu'exige l'installation (compte Apple Developer, TestFlight, distribution ad hoc), et ce qui est impossible sans Mac.
3. **Mises à jour** : EAS Update (mises à jour sans réinstaller) ; ce qui impose une nouvelle installation.
4. **Développement** : comment la responsable, qui teste aujourd'hui dans Expo Go, ferait ses validations (*development build* installé une fois, puis Metro).
5. **Configuration** : comment l'adresse du serveur et l'adresse PowerSync sont fixées dans une application construite (variables `EXPO_PUBLIC_*` au moment de la construction).

Partir de la documentation versionnée d'Expo (voir `mobile/AGENTS.md`), pas de la mémoire.
