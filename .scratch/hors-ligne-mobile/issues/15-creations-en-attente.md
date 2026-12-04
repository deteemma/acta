# 15: Créations en attente

**What to build:** Sans réseau, la création rapide garde l'action sur le téléphone comme création en attente. Elle apparaît dans « Mes actions », marquée « En attente d'envoi ». Au retour du réseau, les créations partent dans l'ordre de saisie, sans doublon. Les refus s'affichent dans une fenêtre, jusqu'à « Compris ».

**Blocked by:** 12 — API : création sans doublon, raisons de refus et dernier APK publié ; 14 — Connexion gardée sans réseau

**Status:** ready-for-agent

Règles : [spécification](../spec.md) HL15 à HL21, HL23 ; [ticket 05](05-creation-rapide-hors-ligne.md), dont le point 8 est remplacé par HL20 ; maquette du [ticket 06](06-maquette-etat-hors-ligne.md) ; glossaire « Création en attente ».

- [ ] Même formulaire en ligne et hors ligne. Avec du réseau, l'envoi est immédiat et un refus s'affiche dans le formulaire. Sans réseau, ou en cas d'échec faute de réseau, l'action est gardée avec le message « Action enregistrée sur le téléphone… » (HL15).
- [ ] Hors ligne, les initiatives proposées sont celles de la copie qui ne sont pas archivées et où mon rôle connu est propriétaire ou contributeur (`canCreateActionIn`). Aucune tâche n'est suggérée hors ligne (HL16).
- [ ] Le téléphone donne l'identifiant (UUID) de l'action et garde l'heure de saisie pour l'ordre d'envoi.
- [ ] Dans « Mes actions », la création en attente figure à sa place, avec « En attente d'envoi » à la place de la référence (HL17). Sa fiche montre la saisie : initiative (code et nom au moment de la saisie), titre, tâche, statut de départ, moi comme responsable.
- [ ] Une création en attente ne se modifie ni ne se supprime (HL17).
- [ ] Envoi au retour du réseau, à l'ouverture et au rafraîchissement :
  - une création à la fois, dans l'ordre de saisie, puis remplacement de la copie (HL4, HL19) ;
  - un refus n'arrête pas les suivantes ;
  - un 401 ouvre l'écran de session expirée (ticket 14), et l'envoi reprend après la reconnexion du même utilisateur ;
  - une panne du serveur n'est pas un refus : la création reste en attente (HL18).
- [ ] Refus selon la réponse de l'API : les trois textes de HL20, plus le refus générique. L'action refusée quitte le téléphone.
- [ ] Fenêtre « {n} action non créée » (HL23) : chaque refus avec « « {titre} » · {initiative} » et sa raison, puis le nombre d'actions envoyées. Elle reste affichée jusqu'à « Compris ». Les refus non lus sont gardés pour le compteur de la pastille (ticket 16).
- [ ] Écran de session expirée et fenêtre d'un autre utilisateur : le nombre de créations en attente s'affiche (HL26, HL28).
- [ ] Textes en français et en anglais, pluriels accordés.
- [ ] Validation dans l'application de développement (HL34) : plusieurs créations en mode avion, retour du réseau, puis un refus provoqué (initiative archivée sur le web entre-temps). Image Docker reconstruite si l'API est touchée.
