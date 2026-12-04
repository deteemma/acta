# Règles de session de Keycloak pour un téléphone sans réseau — faits

Note de recherche du ticket [09](../issues/09-sessions-keycloak-hors-ligne.md),
établie le 04.12.2026. Faits seulement : aucune décision, aucune modification du socle.

Sources principales :

- Fichier de realm du socle : `socle/keycloak/realms/acta.json` (dépôt
  `deteemma/socle`, commit `a7029d7`), appliqué par `socle/scripts/appliquer-realm.sh`
  avec `adorsys/keycloak-config-cli:6.5.1-26`.
- Keycloak du socle : `quay.io/keycloak/keycloak:26.8.2` (`socle/compose.yaml`).
- Instance locale (realm `acta`), lue en lecture seule avec `kcadm.sh` le 04.12.2026.
- [Keycloak 26.8.2 — Server Administration Guide](https://www.keycloak.org/docs/latest/server_admin/index.html)
  (sections [Session and token timeouts](https://www.keycloak.org/docs/latest/server_admin/index.html#_timeouts),
  [Offline access](https://www.keycloak.org/docs/latest/server_admin/index.html#_offline-access),
  [Revoking active sessions](https://www.keycloak.org/docs/latest/server_admin/index.html#_revocation-policy),
  [Remember Me](https://www.keycloak.org/docs/latest/server_admin/index.html#enabling-remember-me)).
- Code source de Keycloak au tag 26.8.2 :
  [`TokenManager.java`](https://github.com/keycloak/keycloak/blob/26.8.2/services/src/main/java/org/keycloak/protocol/oidc/TokenManager.java),
  [`UserResource.java`](https://github.com/keycloak/keycloak/blob/26.8.2/services/src/main/java/org/keycloak/services/resources/admin/UserResource.java).
- [Expo SDK 58 — SecureStore](https://docs.expo.dev/versions/latest/sdk/securestore/),
  [Expo SDK 58 — AuthSession](https://docs.expo.dev/versions/latest/sdk/auth-session/).
- [OpenID Connect Core 1.0](https://openid.net/specs/openid-connect-core-1_0.html).

## 1. Durées de vie avec la configuration du socle

Le fichier de realm ne règle que deux durées (`socle/keycloak/realms/acta.json`) :

```json
"accessTokenLifespan": 300,
"ssoSessionIdleTimeout": 7200,
"rememberMe": true,
```

Les autres valeurs sont celles de Keycloak par défaut. Valeurs lues sur l'instance
locale (`kcadm.sh get realms/acta`) :

| Réglage du realm | Valeur | Soit |
|---|---|---|
| `accessTokenLifespan` | 300 | jeton d'accès : 5 min |
| `ssoSessionIdleTimeout` | 7200 | session SSO, inactivité : 2 h |
| `ssoSessionMaxLifespan` | 36000 | session SSO, maximum : 10 h |
| `ssoSessionIdleTimeoutRememberMe` / `ssoSessionMaxLifespanRememberMe` | 0 / 0 | « Remember Me » sans effet sur les durées |
| `clientSessionIdleTimeout` / `clientSessionMaxLifespan` | 0 / 0 | reprennent les valeurs SSO |
| `offlineSessionIdleTimeout` | 2592000 | session hors ligne, inactivité : 30 jours |
| `offlineSessionMaxLifespanEnabled` | false | session hors ligne sans maximum |
| `offlineSessionMaxLifespan` | 5184000 | 60 jours, inactif tant que le réglage précédent est `false` |
| `revokeRefreshToken` | false | un jeton de rafraîchissement reste réutilisable |

- Le client `mobile` ne règle aucune durée propre (aucun attribut dans le fichier de
  realm ; `attributes` vide sur l'instance locale).
- Le jeton de rafraîchissement ordinaire vit au plus jusqu'à la fin de la session :
  « Client Session Max — The maximum time for a client session and before a refresh
  token expires and invalidates […] when set to zero, uses the same max timeout in
  the SSO Session Max configuration » ; l'inactivité suit « SSO Session Idle »
  ([Session and token timeouts](https://www.keycloak.org/docs/latest/server_admin/index.html#_timeouts)).
  Avec le socle : 2 h sans rafraîchissement, 10 h au total.
- « Remember Me » : « if its value is not greater than zero, it uses the same idle
  timeout as the SSO Session Idle configuration » (même source). Les deux valeurs
  étant à 0, cocher la case ne prolonge rien.
- Où régler : dans `socle/keycloak/realms/acta.json` (clés du realm, ou attributs du
  client `mobile`), puis `socle/scripts/appliquer-realm.sh acta <.env>`.
- Valeurs de la production (VPS) : **non vérifiées** ; elles devraient être
  identiques si le même fichier y a été appliqué.
- Le mobile n'utilise aujourd'hui que le jeton d'accès : `mobile/src/auth.ts` appelle
  `exchangeCodeAsync` puis ne garde que `token.accessToken` et `expiresIn` ; le
  `refreshToken` reçu est ignoré et rien n'est écrit sur le téléphone
  (`mobile/src/session.ts` : variable en mémoire).

## 2. Le scope `offline_access` (jeton hors ligne)

Ce que dit la documentation ([Offline access](https://www.keycloak.org/docs/latest/server_admin/index.html#_offline-access)) :

- « The difference between a refresh token and an offline token is that an offline
  token never expires and is not subject to the SSO Session Idle timeout and SSO
  Session Max lifespan. The offline token is valid after a user logout. You must use
  the offline token for a refresh token action at least once per thirty days or for
  the value of the Offline Session Idle. »
- « If you enable Offline Session Max Limited, offline tokens expire after 60 days even
  if you use the offline token for a refresh token action. »
- Réglage par client : « Client Offline Session Idle and Client Offline Session Max, in
  the client Advanced Settings tab, allow you to have a shorter offline timeouts for a
  specific application. […] Client Offline Session Max is only evaluated in the client
  if Offline Session Max Limited is Enabled at the realm level. »
- « The client application is responsible for persisting the offline token in storage. »
- Conditions de délivrance : « users must have the role mapping for the realm-level
  offline_access role. Clients must also have that role in their scope. Clients must
  add an offline_access client scope as an Optional client scope […], which is done by
  default. » Demande : `scope=offline_access` dans la requête d'autorisation.
- Révocation : « Users can view and revoke offline tokens […] in the User Account
  Console. Administrators can revoke offline tokens for individual users in the Admin
  Console in the Consents tab. […] Administrators can revoke offline tokens by setting
  a revocation policy. »
- Avec « Revoke Refresh Token » activé, chaque jeton hors ligne ne sert qu'une fois
  (non activé dans le socle).

État du socle (instance locale, lecture du 04.12.2026) :

- Client `mobile` : `offline_access` figure dans `optionalClientScopes`
  (`address, phone, organization, offline_access, microprofile-jwt`), valeur par défaut
  de Keycloak, le fichier de realm ne déclarant pas de scopes pour ce client.
- Le rôle `offline_access` fait partie de `default-roles-acta` (avec `view-profile`,
  `uma_authorization`, `manage-account`), donc attribué à chaque compte du realm.
- Conséquence factuelle : sur l'instance locale, ajouter `offline_access` aux `scopes`
  de `useAuthRequest` suffit pour obtenir un jeton hors ligne, sans modifier le socle.
  Avec les valeurs actuelles, ce jeton vit tant qu'il sert au moins une fois tous les
  30 jours, sans maximum.
- Un changement du socle ne serait nécessaire que pour d'autres durées (maximum,
  durée propre au client `mobile`) ou pour rendre la configuration explicite dans le
  fichier de realm. Non vérifié sur la production.
- Non vérifié : l'interface « Consents » / « Offline Access » de la console d'Admin
  n'a pas été ouverte ; la console est fermée sur Internet (commit `86b9891` du socle).

## 3. Où garder le jeton dans Expo Go

D'après [Expo SDK 58 — SecureStore](https://docs.expo.dev/versions/latest/sdk/securestore/) :

- `expo-secure-store` est « Included in Expo Go ». Il n'est pas encore dans
  `mobile/package.json` (installation : `npx expo install expo-secure-store`).
- Stockage : iOS, Keychain (mot de passe générique) ; Android, SharedPreferences
  chiffrées par l'Android Keystore.
- Taille : Expo n'impose pas de limite, mais « some iOS releases refused values above
  roughly 2048 bytes » ; prévoir l'erreur native. La taille d'un jeton hors ligne du
  realm `acta` n'a pas été mesurée.
- Désinstallation : Android, données perdues ; iOS, peuvent survivre à une
  réinstallation avec le même identifiant d'application, sans garantie.
- `keychainAccessible` (iOS) : défaut `WHEN_UNLOCKED` ; `AFTER_FIRST_UNLOCK` permet la
  lecture appareil verrouillé après un premier déverrouillage.
- `requireAuthentication` (biométrie) : « not supported in Expo Go when biometric
  authentication is available ». Sans biométrie, l'option n'est pas utilisée.
- Clés : caractères alphanumériques, `.`, `-` et `_`.

## 4. Retour du réseau avec un jeton de rafraîchissement expiré

- `expo-auth-session` ([AuthSession](https://docs.expo.dev/versions/latest/sdk/auth-session/)) :
  `refreshAsync(config, discovery)` et `TokenResponse.refreshAsync` renvoient un nouveau
  `TokenResponse` ; `isTokenFresh()` / `shouldRefresh()` disent s'il faut rafraîchir ;
  `TokenResponse` expose `refreshToken`, `expiresIn`, `issuedAt`, `idToken`.
  `revokeAsync` révoque un jeton auprès du fournisseur.
- Refus de Keycloak (code de `TokenManager.validateToken`, 26.8.2) : un jeton hors ligne
  dont la session a dépassé ses délais donne `invalid_grant` « Offline session not
  active » et la session hors ligne est révoquée ; un jeton ordinaire donne
  « Session not active ».
- Effacer ou non le contenu local relève de l'application : ni Keycloak ni
  `expo-auth-session` n'agissent sur les données du téléphone. La reconnexion est une
  nouvelle requête d'autorisation (code + PKCE) dans le navigateur, qui exige le réseau.
- Même utilisateur : le `sub` est « locally unique and never reassigned within the
  Issuer » ([OpenID Connect Core 1.0, § 2](https://openid.net/specs/openid-connect-core-1_0.html#IDToken)).
  Comparer le `sub` gardé avec celui du nouveau jeton identifie la personne ; c'est déjà
  l'identifiant utilisé par l'API (`api/src/auth/oidc-verifier.service.ts` : `id = payload.sub`).
- `prompt` (`login`, `select_account`, …) est disponible dans `AuthRequestConfig` ;
  `login_hint` n'y est pas un champ dédié (seulement pour Google) et passerait par
  `extraParams`. Prise en charge de `login_hint` par la page de connexion de
  Keycloak : **non vérifiée** dans la documentation consultée.

## 5. Désactivation, retrait d'admission, Google ou Microsoft

Désactivation d'un compte dans ACTA (`api/src/admin/admin.service.ts`) : la base marque
`deactivated_at`, puis Keycloak reçoit `enabled: false`
(`KeycloakAdminService.setEnabled`) et `POST /users/{id}/logout`
(`KeycloakAdminService.logout`).

- Rafraîchissement refusé : `TokenManager.validateToken` lève `invalid_grant` « User
  disabled » si `!user.isEnabled()`, pour les jetons ordinaires comme hors ligne
  ([source 26.8.2](https://github.com/keycloak/keycloak/blob/26.8.2/services/src/main/java/org/keycloak/protocol/oidc/TokenManager.java)).
- `POST /users/{id}/logout` (`UserResource.logout`) : pose un « not before » sur
  l'utilisateur et déconnecte les sessions de `getUserSessionsStream`. Que ce flux
  inclue les sessions hors ligne, et que le « not before » utilisateur soit vérifié au
  rafraîchissement d'un jeton hors ligne (la vérification du jeton de rafraîchissement
  ne contrôle que les « not before » du realm et du client) : **non établi** par la
  lecture du code. Conséquence ouverte : après une réactivation, un ancien jeton hors
  ligne pourrait redevenir utilisable ; à tester.
- Jeton d'accès déjà délivré : l'API ne fait que vérifier sa signature
  (`jwtVerify`), il reste accepté jusqu'à son expiration (5 min au plus). La
  documentation le dit aussi : « Clicking Sign out all active sessions does not revoke
  outstanding access tokens. »
- Sans réseau, aucune de ces vérifications n'a lieu : le téléphone ne l'apprend qu'au
  premier rafraîchissement ou appel à l'API.

Retrait d'admission (Demande d'accès, ADR-0026) : c'est une donnée d'ACTA, pas de
Keycloak. Keycloak continue de rafraîchir le jeton ; c'est le guard de l'API
(`api/src/auth/auth.guard.ts`, `UsersService.admit`) qui refuse ensuite les routes
réservées aux personnes admises. Effet sur la synchronisation PowerSync : non examiné
ici.

Connexion Google ou Microsoft (ADR-0026, ADR-0027) :

- Le rafraîchissement (`validateToken`) ne consulte pas le fournisseur d'identité
  d'origine : un jeton hors ligne obtenu par Google ou Microsoft se rafraîchit comme
  les autres tant que le compte Keycloak est actif.
- Désactiver un fournisseur dans ACTA ne touche pas aux sessions en cours
  (`KeycloakAdminService.setIdentityProviderEnabled`, commentaire « les sessions en
  cours ne changent pas (CE27) ») ; même constat attendu pour les sessions hors ligne,
  non testé.

## Ce qui n'a pas pu être vérifié

- Valeurs du realm `acta` en production.
- Taille réelle d'un jeton hors ligne du realm `acta` (limite iOS d'environ 2048 octets).
- Effet exact de `POST /users/{id}/logout` sur les sessions hors ligne, et sort d'un
  jeton hors ligne après réactivation du compte.
- Prise en charge de `login_hint` par Keycloak.
- Comportement réel dans Expo Go (aucun essai sur téléphone).
