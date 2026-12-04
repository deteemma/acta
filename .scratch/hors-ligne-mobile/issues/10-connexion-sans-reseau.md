# Garder la connexion sans réseau

Type: grilling
Status: claimed
Label: wayfinder:grilling
Blocked by: 09

## Question

Pour consulter ses actions en atelier, l'utilisateur doit pouvoir rouvrir l'application sans réseau. Or aujourd'hui, la connexion se perd à chaque relance. À partir de [Règles de session de Keycloak pour un téléphone sans réseau](09-sessions-keycloak-hors-ligne.md), décider avec la responsable :

- la connexion survit-elle à la relance de l'application, et combien de temps au plus sans réseau ?
- au retour du réseau, si la session a expiré : faut-il se reconnecter, et que deviennent la copie locale et les créations en attente pendant ce temps ?
- si un autre utilisateur se connecte sur le même téléphone : effacement du contenu local, et sort des créations en attente de l'utilisateur précédent ;
- un compte désactivé ou une admission retirée pendant que le téléphone est hors ligne : que voit l'utilisateur au retour du réseau ?
