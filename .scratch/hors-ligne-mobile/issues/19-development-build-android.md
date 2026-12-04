# 19: Development build Android

**What to build:** Une application ACTA de développement (development build), installée sur le téléphone Android de la responsable, remplace Expo Go pour essayer le mobile. Elle charge le code depuis le serveur de développement du PC, comme Expo Go, mais utilise le schéma `acta://` pour revenir de la connexion. Après « Connexion », on revient dans ACTA, connecté.

**Status:** ready-for-agent

Origine : [ticket 18](18-connexion-du-mobile-dans-expo-go.md) (dans Expo Go, la connexion ne revient pas dans l'application ; décision de la responsable du 04.12.2026 de passer au development build, dans un ticket à part, avant le ticket 13).

Règles : [spécification](../spec.md) HL29, HL30 (construction sur le poste Windows, sans compte Expo ni EAS), HL34 ; [ADR-0030](../../../docs/adr/0030-hors-ligne-mobile-par-copie-locale.md) décision 6 ; [ADR-0031](../../../docs/adr/0031-numero-de-version-du-mobile.md) décision 2 (« version local » sur le poste de développement).

- [ ] Lire `mobile/AGENTS.md` et la documentation Expo du SDK 58 (development build construit localement, sans EAS).
- [ ] Outils Android installés sur le PC (ce qu'exige la construction locale) ; ils servent aussi au ticket 17. Marche à suivre écrite pour la responsable si une étape lui revient (téléphone : installation de l'application, « débogage USB » si nécessaire).
- [ ] L'application de développement se construit sur le poste Windows et s'installe sur le téléphone ; elle charge le code du serveur de développement du PC.
- [ ] Dans l'application de développement, la connexion par compte et mot de passe, puis par Google, ramène dans ACTA, connecté (critère repris du ticket 18). Si le blocage persiste, sa cause est trouvée, avec les journaux du téléphone.
- [ ] « Mes actions », la fiche, la création rapide et la liste des initiatives fonctionnent en ligne (case reprise des tickets 11 et 18).
- [ ] La marche à suivre pour lancer le mobile sur le téléphone est écrite là où l'agent la retrouvera (`CLAUDE.md`, tableau des commandes, ou `mobile/AGENTS.md`).

## Questions ouvertes

- HL29 et HL34 disent que les tickets se valident dans Expo Go. Avec ce ticket, ils se valideraient dans l'application de développement. À confirmer par la responsable avant de modifier la spécification.
