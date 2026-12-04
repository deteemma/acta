# Maquette de l'état hors ligne sur le téléphone

Type: prototype
Status: resolved
Label: wayfinder:prototype
Blocked by: 05, 10

## Question

Comment l'utilisateur voit-il qu'il travaille hors ligne, et ce qui reste à remonter ? Réaliser une maquette jetable et la soumettre à la responsable :

- indicateur « hors ligne » et date de la dernière synchronisation ;
- créations en attente (nombre, marque sur l'action dans « Mes actions ») ;
- présentation d'un refus du serveur au retour du réseau, avec les textes fixés dans [Création rapide d'une action hors ligne : règles](05-creation-rapide-hors-ligne.md) ;
- fonctions disponibles en ligne seulement (création d'initiative, filtre des initiatives archivées) : désactivées avec explication, ou masquées ;
- première ouverture sans réseau, avant toute synchronisation ;
- déconnexion avec des créations non remontées (avertissement, perte) ;
- session expirée au retour du réseau : écran de connexion, données cachées en attendant, décidé dans [Garder la connexion sans réseau](10-connexion-sans-reseau.md) ;
- connexion d'un autre utilisateur alors que des créations de l'utilisateur précédent attendent : avertissement avec leur nombre et confirmation, même ticket ;
- emplacement de « version x » et message non bloquant « nouvelle version disponible » avec le lien de téléchargement, décidés dans [Comment ACTA mobile arrive sur les téléphones](04-distribution-de-l-application.md).

Tous les textes sont fixés en français et en anglais.

## Réponse

Décidé avec la responsable fonctionnelle le 04.12.2026 sur la maquette : **variante B**, avec les fonctions disponibles en ligne seulement **grisées** et non masquées ; toutes les propositions acceptées.

Maquette (source primaire, jamais fusionnée) : branche `prototype/maquette-etat-hors-ligne`, fichier `mobile/prototype-etat-hors-ligne.html` (variante `?variant=B`, onze situations).

1. **Indicateur** : une pastille dans l'en-tête, à gauche de la langue, affichée seulement s'il y a quelque chose à signaler :
   - hors ligne : icône nuage barré et « Hors ligne » ;
   - en ligne avec des créations en attente ou un refus non lu : icône nuage et « En ligne » ;
   - un compteur sur la pastille donne le nombre de créations en attente et de refus non lus ;
   - en ligne, sans rien à signaler, pas de pastille ; s'il n'y a qu'une nouvelle version, la pastille montre l'icône nuage et un compteur à 1.
2. **Feuille « Synchronisation »** : un appui sur la pastille l'ouvre. On y trouve l'état (« Hors ligne » ou « En ligne »), la date de la dernière synchronisation, la liste des créations en attente (ou « Tout est envoyé. »), puis une partie « Application » avec « version x » et, s'il y a lieu, la nouvelle version et son lien « Télécharger ». Elle se ferme par « Fermer ».
3. **Créations en attente dans « Mes actions »** : marque « En attente d'envoi » à la place de la référence (ticket 05), à leur place habituelle dans la liste.
4. **Refus au retour du réseau** : une fenêtre « {n} action non créée » s'ouvre. Pour chaque refus, elle rappelle « « {titre} » · {initiative} » et donne la raison fixée au ticket 05. Elle indique aussi les actions envoyées (« Retour du réseau : {n} action envoyée. »). Elle reste affichée jusqu'à « Compris ».
5. **Fonctions disponibles en ligne seulement**, hors ligne : visibles et grisées, avec une phrase d'explication :
   - formulaire de création d'une initiative : « La création d'une initiative demande du réseau. » ;
   - filtre sur une initiative archivée dans « Mes actions » : « Les actions des initiatives archivées ne se consultent qu'en ligne. »
6. **Première ouverture** :
   - pas encore connecté et sans réseau : écran de connexion avec « La connexion demande du réseau. Réessayez une fois connecté à Internet. » ;
   - connecté, mais rien encore sur le téléphone : « Rien sur ce téléphone pour l'instant » et « Vos actions et vos initiatives se chargeront au retour du réseau. »
7. **Déconnexion** : un avertissement seulement s'il reste des créations en attente (« Se déconnecter ? », « {n} actions n'ont pas encore été envoyées. Si vous vous déconnectez maintenant, elles seront perdues. », boutons « Annuler » et « Se déconnecter et les perdre »). Sans création en attente, rien ne change : pas de confirmation.
8. **Session expirée au retour du réseau** : l'écran de connexion affiche « Votre session a expiré », « Reconnectez-vous pour retrouver vos actions. » et, s'il en reste, « {n} actions attendent d'être envoyées : elles partiront après votre reconnexion. »
9. **Un autre utilisateur se connecte** alors que des créations attendent : fenêtre « Effacer les données de l'utilisateur précédent ? », « Ce téléphone garde {n} actions d'un autre utilisateur, qui n'ont pas été envoyées. Si vous continuez, elles seront effacées définitivement. », boutons « Annuler » et « Effacer et continuer ». Le nom de l'utilisateur précédent n'est pas affiché. « Annuler » ramène à l'écran de connexion, sans connecter le nouvel utilisateur.
10. **Version** : « version x » dans la feuille « Synchronisation » et en bas de l'écran de connexion. La nouvelle version s'annonce par un message en bas de l'écran, au-dessus du bouton « + Action » : « Une nouvelle version d'ACTA est disponible ({v}). » avec le lien « Télécharger ».

**Textes anglais**, retenus tels que dans la maquette : *Offline*, *Online*, *Last synced: {when}* (*today at {time}*), *Sync*, *Everything has been sent.*, *App*, *Close*, *{n} action not created*, *“{title}” · {initiative}*, *Back online: {n} action sent.*, *Got it*, *Creating an initiative requires a network connection.*, *Actions of archived initiatives can only be viewed online.*, *Signing in requires a network connection. Try again once you are online.*, *Nothing on this phone yet*, *Your actions and initiatives will load when the network is back.*, *Sign out?*, *{n} actions have not been sent yet. If you sign out now, they will be lost.*, *Sign out and lose them*, *Your session has expired*, *Sign in again to get your actions back.*, *{n} actions are waiting to be sent: they will go after you sign in again.*, *Erase the previous user’s data?*, *This phone holds {n} actions from another user that have not been sent. If you continue, they will be permanently erased.*, *Erase and continue*, *version {v}*, *A new version of ACTA is available ({v}).*, *Download*. Les pluriels (« 1 action ») s'accordent dans les deux langues.
