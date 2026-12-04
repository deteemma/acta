# Règles de session de Keycloak pour un téléphone sans réseau

Type: research
Status: open
Label: wayfinder:research

## Question

Aujourd'hui, le mobile garde le jeton d'accès en mémoire seulement (`mobile/src/auth.ts`, `mobile/src/session.ts`) : relancer l'application sans réseau ramène à l'écran de connexion, qui exige le réseau. Établir les faits dont dépend [Garder la connexion sans réseau](10-connexion-sans-reseau.md) :

- avec la configuration Keycloak du socle (realm, client mobile, connexion par `expo-auth-session` en code + PKCE), quelle est la durée de vie du jeton d'accès, du jeton de rafraîchissement et de la session SSO (inactivité, maximum) ? Où ces valeurs sont-elles réglées dans le socle ?
- que permet le scope `offline_access` (jeton hors ligne) : durées, révocation, réglage par client ? Faut-il un changement du socle pour l'activer ?
- où garder ce jeton sur le téléphone dans Expo Go (`expo-secure-store` est inclus, sans biométrie) ?
- au retour du réseau avec un jeton de rafraîchissement expiré : peut-on se reconnecter sans effacer le contenu local, et vérifier que c'est le même utilisateur ?
- effet d'une désactivation du compte, d'un retrait d'admission ou d'une connexion Google ou Microsoft (ADR-0026, ADR-0027) sur un jeton hors ligne déjà délivré.

Consigner les faits ; aucune décision ni modification du socle.
