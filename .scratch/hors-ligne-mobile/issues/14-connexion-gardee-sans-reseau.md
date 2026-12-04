# 14: Connexion gardée sans réseau

**What to build:** La connexion survit à la relance de l'application, avec ou sans réseau, grâce à un jeton hors ligne de Keycloak gardé sur le téléphone. Une session expirée au retour du réseau cache la copie jusqu'à la reconnexion du même utilisateur. Un autre utilisateur qui se connecte efface le contenu du précédent.

**Blocked by:** 13 — Copie locale et consultation hors ligne

**Status:** ready-for-agent

Règles : [spécification](../spec.md) HL8 à HL14, HL26, HL27 (connexion sans réseau), HL28 ; [ticket 09](09-sessions-keycloak-hors-ligne.md) ; [ticket 10](10-connexion-sans-reseau.md) ; maquette du [ticket 06](06-maquette-etat-hors-ligne.md).

- [ ] Le mobile demande `offline_access` à la connexion et range le jeton dans `expo-secure-store` (HL8). Vérifier que le client `mobile` du realm le permet déjà. Rien ne change dans le socle ni dans les durées de Keycloak (HL9).
- [ ] Relance sans réseau : ouverture directe sur la copie, sans écran de connexion. Relance avec réseau : renouvellement silencieux.
- [ ] Pas de connexion et pas de réseau : l'écran de connexion affiche « La connexion demande du réseau. Réessayez une fois connecté à Internet. » (HL27).
- [ ] Renouvellement refusé au retour du réseau, que la session ait expiré ou que le compte ait été désactivé (HL10, HL13, HL28) :
  - écran « Votre session a expiré », copie cachée mais gardée ;
  - le nombre de créations en attente s'affiche dès qu'elles existent (ticket 15).
- [ ] Reconnexion du même utilisateur (même `sub`) : remplacement de la copie. L'envoi préalable des créations en attente se branche au ticket 15.
- [ ] Connexion d'un autre utilisateur (`sub` différent) : effacement du contenu du précédent avant tout chargement (HL12). La fenêtre d'avertissement HL26 s'affiche s'il reste des créations en attente, et « Annuler » ramène à l'écran de connexion sans connecter personne.
- [ ] Déconnexion volontaire : jeton, copie et créations en attente effacés (HL11).
- [ ] Textes en français et en anglais, tels que fixés au ticket 06.
- [ ] Validation dans l'application de développement (HL34) : relance en mode avion, session expirée (forcée depuis Keycloak), changement d'utilisateur.
