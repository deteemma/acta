# 18: Connexion du mobile dans Expo Go

**What to build:** Dans Expo Go sur Android, après « Connexion » sur la page de connexion d'ACTA, on revient dans l'application, connecté. Aujourd'hui, la page reste affichée, bouton grisé, et rien ne se passe : impossible d'essayer le mobile sur un téléphone.

**Status:** wontfix (décision de la responsable fonctionnelle le 04.12.2026 : remplacé par le [ticket 19](19-development-build-android.md))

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

## Commentaires

### 04.12.2026 : diagnostic arrêté, cause non prouvée

Établi :

- Sur la page de connexion de production, le bouton se grise à l'envoi du formulaire (`onsubmit="login.disabled = true"`, thème Keycloak). Le formulaire part donc bien ; c'est le renvoi `302` vers `exp://…` qui n'est pas suivi sur le téléphone, ou pas transmis à l'application.
- La politique de sécurité de la page (`Content-Security-Policy: frame-src 'self'; frame-ancestors 'self'; object-src 'none';`) n'a pas de `form-action` : elle n'empêche pas le renvoi vers `exp://`.
- La documentation d'`expo-auth-session` du SDK 58 présente Expo Go comme pris en charge (adresse de retour `exp://…/--/…`) ; elle ne signale pas de limite connue.
- Aucun moyen d'observer le téléphone depuis le PC : ni émulateur, ni adb.

Pistes restées ouvertes :

1. Chrome (Custom Tab) refuse d'ouvrir Expo Go à la suite du renvoi.
2. Expo Go reçoit le renvoi, mais ne le transmet pas à la session de connexion.
3. L'adresse de retour est modifiée en chemin (un forum Keycloak signale le retrait du port d'une adresse à schéma personnalisé) ; l'essai local gardait `:8081`, la production n'a pas été vérifiée.

Décision de la responsable : ne pas poursuivre dans Expo Go. Le mobile s'essaie dans un development build (schéma `acta://`, qui écarte les pistes 2 et 3), à construire dans le [ticket 19](19-development-build-android.md), avant le ticket 13. Les critères de ce ticket y sont repris.
