# 19: Development build Android

**What to build:** Une application ACTA de développement (development build), installée sur le téléphone Android de la responsable, remplace Expo Go pour essayer le mobile. Elle charge le code depuis le serveur de développement du PC, comme Expo Go, mais utilise le schéma `acta://` pour revenir de la connexion. Après « Connexion », on revient dans ACTA, connecté.

**Status:** done (validé par la responsable fonctionnelle le 05.12.2026)

Origine : [ticket 18](18-connexion-du-mobile-dans-expo-go.md) (dans Expo Go, la connexion ne revient pas dans l'application ; décision de la responsable du 04.12.2026 de passer au development build, dans un ticket à part, avant le ticket 13).

Règles : [spécification](../spec.md) HL29, HL30 (construction sur le poste Windows, sans compte Expo ni EAS), HL34 ; [ADR-0030](../../../docs/adr/0030-hors-ligne-mobile-par-copie-locale.md) décision 6 ; [ADR-0031](../../../docs/adr/0031-numero-de-version-du-mobile.md) décision 2 (« version local » sur le poste de développement).

- [x] Lire `mobile/AGENTS.md` et la documentation Expo du SDK 58 (development build construit localement, sans EAS).
- [x] Outils Android installés sur le PC (ce qu'exige la construction locale) ; ils servent aussi au ticket 17. Marche à suivre écrite pour la responsable si une étape lui revient (téléphone : installation de l'application, « débogage USB » si nécessaire).
- [x] L'application de développement se construit sur le poste Windows et s'installe sur le téléphone ; elle charge le code du serveur de développement du PC.
- [x] Dans l'application de développement, la connexion par compte et mot de passe, puis par Google, ramène dans ACTA, connecté (critère repris du ticket 18). Si le blocage persiste, sa cause est trouvée, avec les journaux du téléphone.
- [x] « Mes actions », la fiche, la création rapide et la liste des initiatives fonctionnent en ligne (case reprise des tickets 11 et 18).
- [x] La marche à suivre pour lancer le mobile sur le téléphone est écrite là où l'agent la retrouvera (`CLAUDE.md`, tableau des commandes, ou `mobile/AGENTS.md`).

## Commentaires

- 04.12.2026 : la responsable confirme que les tickets se valident désormais dans l'application de développement ; HL29 et HL34 sont modifiés en ce sens.
- 04.12.2026, décisions de la responsable :
  - l'application de développement a son propre identifiant, `fr.socle_eagtasq.acta_mobile.dev`, et s'appelle « ACTA dev » ; elle cohabite sur le téléphone avec l'APK des BA, qui garde `fr.socle_eagtasq.acta_mobile` (HL32). L'APK se construit avec `APP_VARIANT=production` (`mobile/app.config.ts`), à reprendre au ticket 17 ;
  - les deux applications répondent au même schéma `acta://` ; si les deux sont installées, Android peut demander laquelle ouvrir au retour de la connexion.
  - la responsable accepte les licences du SDK Android, validées en son nom sur le poste de développement.

### 04.12.2026 — Compte rendu

- Poste : JDK 17 Microsoft (winget), SDK Android en ligne de commande sans Android Studio (plateforme 37.0, outils de construction 37.0.0, NDK 27.1.12297006, CMake 3.31.6), variables d'utilisateur `JAVA_HOME`, `ANDROID_HOME`, `Path`. Première construction : 25 minutes.
- Téléphone de la responsable : OPPO Reno6 Pro 5G. Le « Débogage USB » n'a pas pu être activé (le téléphone ne présentait au PC que le partage de connexion, puis le transfert de fichiers). Installation par une autre voie : l'APK est copié dans « Download » en transfert de fichiers (`scripts/copier-apk-telephone.ps1`), puis installé depuis le gestionnaire de fichiers.
- « ACTA dev » charge le code du serveur de développement du PC (`http://192.168.1.167:8081`, `mobile/.env` sur la production). La responsable s'est connectée par compte et mot de passe, puis par Google : retour dans ACTA, connectée. « Mes actions », la fiche, la création rapide et la liste des initiatives fonctionnent.
- Cause du blocage du ticket 18 : non recherchée, puisqu'il ne se reproduit pas avec le schéma `acta://` ; il était donc propre au renvoi vers `exp://` d'Expo Go (pistes 1 à 3 du ticket 18). Les journaux du téléphone n'ont pas été nécessaires.

### 05.12.2026 — Décisions de la responsable fonctionnelle (revue)

1. **Pas de nouvel ADR** pour « ACTA dev remplace Expo Go » : la décision est tracée dans les tickets 18 et 19 et dans HL29 ; `expo-dev-client` n'est pas un module de stockage, la décision 6 de l'ADR-0030 n'est pas enfreinte.
2. **Essais contre la production** : acceptés ; la responsable supprime elle-même, depuis le web, les actions créées pendant les essais.
3. Ticket validé.
