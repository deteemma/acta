# Garder la connexion sans réseau

Type: grilling
Status: resolved
Label: wayfinder:grilling
Blocked by: 09

## Question

Pour consulter ses actions en atelier, l'utilisateur doit pouvoir rouvrir l'application sans réseau. Or aujourd'hui, la connexion se perd à chaque relance. À partir de [Règles de session de Keycloak pour un téléphone sans réseau](09-sessions-keycloak-hors-ligne.md), décider avec la responsable :

- la connexion survit-elle à la relance de l'application, et combien de temps au plus sans réseau ?
- au retour du réseau, si la session a expiré : faut-il se reconnecter, et que deviennent la copie locale et les créations en attente pendant ce temps ?
- si un autre utilisateur se connecte sur le même téléphone : effacement du contenu local, et sort des créations en attente de l'utilisateur précédent ;
- un compte désactivé ou une admission retirée pendant que le téléphone est hors ligne : que voit l'utilisateur au retour du réseau ?

## Réponse

Décidé avec la responsable fonctionnelle le 04.12.2026 (toutes les recommandations acceptées).

1. **La connexion survit à la relance**, avec ou sans réseau. Le téléphone demande à Keycloak un jeton hors ligne (`offline_access`, déjà permis pour le client `mobile`) et le range dans `expo-secure-store`. À la relance sans réseau, l'application s'ouvre directement sur la copie locale, sans écran de connexion. Avec du réseau, elle renouvelle la connexion en silence. Seule la déconnexion volontaire efface la connexion, avec tout le contenu local.
2. **Durée sans réseau** : les valeurs par défaut de Keycloak. Le jeton doit servir au moins une fois tous les 30 jours et n'a pas de durée maximale. Un téléphone resté plus de 30 jours sans réseau demande une reconnexion au retour du réseau. Rien ne change dans le socle.
3. **Session expirée au retour du réseau** (Keycloak refuse le renouvellement ; une expiration et un compte désactivé se ressemblent) :
   - l'application affiche l'écran de connexion et ne montre plus la copie locale ;
   - la copie locale et les créations en attente restent sur le téléphone, sans être montrées ;
   - après la reconnexion du **même** utilisateur (même identifiant `sub`), les créations en attente partent dans l'ordre de saisie et la copie est remplacée.
4. **Un autre utilisateur se connecte sur le téléphone** (après l'expiration de la session de l'utilisateur précédent, sans déconnexion) : la copie locale et les créations en attente de l'utilisateur précédent sont effacées avant l'ouverture de celles du nouvel utilisateur. S'il reste des créations en attente, un avertissement préalable en donne le nombre et demande confirmation. Le texte se fixe sur la [maquette](06-maquette-etat-hors-ligne.md).
5. **Compte désactivé ou admission retirée pendant que le téléphone est hors ligne** :
   - **compte désactivé** : au retour du réseau, c'est le cas du point 3. Keycloak refuse ensuite la connexion, et les données restent cachées. Elles ne sont effacées que si un autre utilisateur se connecte (point 4) ou si l'application est désinstallée ;
   - **admission retirée** : l'initiative quitte le téléphone à la synchronisation suivante (cadre fixé au démarrage). Ses créations en attente reçoivent le refus « Vous n'avez plus le droit de créer une action dans l'initiative {initiative}. » ([Création rapide d'une action hors ligne : règles](05-creation-rapide-hors-ligne.md), point 8) ;
   - sans réseau, le téléphone ne peut rien apprendre : l'utilisateur consulte sa copie jusqu'au retour du réseau.

Pas d'ADR : le choix du jeton hors ligne découle de l'ADR-0030 et se défait sans peine.
