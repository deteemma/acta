# 18: Connexion du mobile dans Expo Go

**What to build:** Dans Expo Go sur Android, après « Connexion » sur la page de connexion d'ACTA, on revient dans l'application, connecté. Aujourd'hui, la page reste affichée, bouton grisé, et rien ne se passe : impossible d'essayer le mobile sur un téléphone.

**Status:** needs-triage

## Constat (04.12.2026)

- Téléphone Android, navigateur par défaut Chrome ; Expo Go lancé depuis le PC (`exp://192.168.1.167:8081`), `mobile/.env` pointé sur la production (`https://acta.socle-eagtasq.fr`).
- Premier essai avec Google, puis avec un compte et un mot de passe : même blocage. Fermer Expo Go, l'onglet Chrome et relancer le serveur de développement n'y change rien.
- Côté serveur, tout est correct :
  - le client Keycloak `mobile` de la production accepte `acta://*` et `exp://*` ;
  - les connexions sont acceptées (sessions du client `mobile` ouvertes à chaque essai) ;
  - rejouée sans téléphone en local, la connexion répond `302` vers `exp://192.168.1.167:8081/--/auth?state=…&code=…`.
- Le blocage est donc sur le téléphone : le renvoi vers `exp://…` ne rouvre pas Expo Go, ou Expo Go ne le transmet pas à la session de connexion (`expo-auth-session`, `expo-web-browser`).
- Les événements Keycloak ne sont pas enregistrés en production, et ni l'API ni Caddy ne journalisent les requêtes : on ne sait pas si l'échange du code a eu lieu.

## Pistes

- Lire la documentation d'`expo-auth-session` et d'`expo-web-browser` pour le SDK 58 (Expo Go, Android, Chrome Custom Tabs) ; chercher un problème connu de renvoi vers `exp://` après un formulaire envoyé.
- Essayer avec le serveur de développement local et un téléphone qui joint `acta.localhost` et `auth.localhost`, ou avec un émulateur Android, pour lire les journaux du téléphone.
- Vérifier si le problème existe aussi avec le schéma `acta://` (development build ou APK du ticket 17).

## Critères

- [ ] Cause trouvée et décrite ici.
- [ ] Dans Expo Go, la connexion par compte et mot de passe, puis par Google, ramène dans ACTA, connecté.
- [ ] « Mes actions », la fiche, la création rapide et la liste des initiatives fonctionnent en ligne (case reprise du ticket 11).
