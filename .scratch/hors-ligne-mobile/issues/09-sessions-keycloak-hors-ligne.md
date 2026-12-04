# Règles de session de Keycloak pour un téléphone sans réseau

Type: research
Status: resolved
Label: wayfinder:research

## Question

Aujourd'hui, le mobile garde le jeton d'accès en mémoire seulement (`mobile/src/auth.ts`, `mobile/src/session.ts`) : relancer l'application sans réseau ramène à l'écran de connexion, qui exige le réseau. Établir les faits dont dépend [Garder la connexion sans réseau](10-connexion-sans-reseau.md) :

- avec la configuration Keycloak du socle (realm, client mobile, connexion par `expo-auth-session` en code + PKCE), quelle est la durée de vie du jeton d'accès, du jeton de rafraîchissement et de la session SSO (inactivité, maximum) ? Où ces valeurs sont-elles réglées dans le socle ?
- que permet le scope `offline_access` (jeton hors ligne) : durées, révocation, réglage par client ? Faut-il un changement du socle pour l'activer ?
- où garder ce jeton sur le téléphone dans Expo Go (`expo-secure-store` est inclus, sans biométrie) ?
- au retour du réseau avec un jeton de rafraîchissement expiré : peut-on se reconnecter sans effacer le contenu local, et vérifier que c'est le même utilisateur ?
- effet d'une désactivation du compte, d'un retrait d'admission ou d'une connexion Google ou Microsoft (ADR-0026, ADR-0027) sur un jeton hors ligne déjà délivré.

Consigner les faits ; aucune décision ni modification du socle.

## Réponse

Recherche du 04.12.2026 sur Keycloak 26.8.2. La note complète, avec ses sources, se trouve sur la branche jetable `research/sessions-keycloak-hors-ligne`, fichier `.scratch/hors-ligne-mobile/research/09-sessions-keycloak-hors-ligne.md`.

- **Durées du socle** : le fichier `socle/keycloak/realms/acta.json` fixe deux valeurs. Le reste suit les valeurs par défaut de Keycloak.
  - Le jeton d'accès vit 5 min.
  - La session SSO tombe après 2 h d'inactivité, et au plus après 10 h.
  - Un jeton de rafraîchissement ordinaire suit la session : 2 h sans servir, 10 h au plus.
  - « Remember Me » ne prolonge rien, et le client `mobile` n'a pas de durée propre.
- **Le mobile ignore aujourd'hui le jeton de rafraîchissement** : `mobile/src/auth.ts` ne garde que le jeton d'accès, et rien n'est écrit sur le téléphone.
- **Jeton hors ligne (`offline_access`)** :
  - il échappe aux délais de la session SSO ;
  - il doit servir au moins une fois tous les 30 jours ;
  - il n'a pas de durée maximale, sauf si l'on active « Offline Session Max Limited » (60 jours par défaut) ;
  - ces durées peuvent être raccourcies pour le seul client `mobile` ;
  - il se révoque par la console, par l'utilisateur lui-même ou par une politique de révocation.
- **Rien à changer dans le socle pour l'obtenir** : `offline_access` est déjà un scope optionnel du client `mobile`, et le rôle fait partie des rôles par défaut. Il suffit de l'ajouter aux scopes de la connexion du mobile. Le socle ne changerait que pour fixer d'autres durées.
- **Stockage sur le téléphone** : `expo-secure-store` est inclus dans Expo Go. Il range les données dans le Keychain sur iOS et dans le Keystore sur Android, et fonctionne sans biométrie. Certaines versions d'iOS ont refusé les valeurs de plus d'environ 2 Ko : à vérifier avec un vrai jeton.
- **Reconnexion** : quand la session a expiré, Keycloak répond `invalid_grant`.
  - Les données du téléphone restent intactes ; les garder ou les effacer est un choix de l'application.
  - La reconnexion passe par le navigateur et exige le réseau.
  - Le même utilisateur se reconnaît à son identifiant `sub`, qui n'est jamais réattribué. L'API s'en sert déjà.
- **Compte désactivé** : tout rafraîchissement échoue, y compris celui d'un jeton hors ligne. Un jeton d'accès déjà délivré reste accepté jusqu'à 5 min. Un téléphone sans réseau ne l'apprend qu'au premier appel suivant.
- **Admission retirée** : le jeton continue de se rafraîchir, et c'est l'API qui refuse l'accès.
- **Connexion par Google ou Microsoft** : le rafraîchissement ne consulte pas le fournisseur d'origine, et désactiver un fournisseur ne touche pas aux sessions en cours (CE27).
- **Non vérifié** :
  - les valeurs du realm en production ;
  - la taille réelle d'un jeton hors ligne ;
  - le sort d'un ancien jeton hors ligne si le compte est réactivé ;
  - le comportement réel dans Expo Go sur un téléphone.
