# Spécification — Modifier une action sur le mobile, en ligne et hors ligne

**Status:** ready-for-agent

Second lot du mobile, à la suite de la [spécification du premier lot](../hors-ligne-mobile/spec.md) (HL1 à HL35), dont les règles restent en vigueur sauf là où celles-ci les remplacent. Cadré avec la responsable fonctionnelle le 06.12.2026 ([carte](map.md)) :
- [ticket 01 — règles de modification](issues/01-regles-de-modification.md) ;
- [ticket 02 — maquette](issues/02-maquette-fiche-modifiable.md), variante B « Consulter, puis « Modifier » » retenue, textes validés ; maquette complète sur la branche `prototype/maquette-fiche-modifiable` ;
- questions tranchées pendant la rédaction (06.12.2026) : voir à la fin.

Décisions d'architecture : [ADR-0001](../../docs/adr/0001-topologie.md) (le serveur est la source de vérité) et [ADR-0030](../../docs/adr/0030-hors-ligne-mobile-par-copie-locale.md) (copie locale, sans PowerSync), inchangés ; [ADR-0032](../../docs/adr/0032-modifications-hors-ligne-dans-la-file-des-envois.md) accepté le 06.12.2026 : la file de l'ADR-0030, point 4, s'étend aux modifications.

Interprétations de la rédaction (statuts du type Action, place de la première saisie, initiative d'une création à corriger) confirmées par la responsable le 06.12.2026.

Vocabulaire : [`CONTEXT.md`](../../CONTEXT.md) — Envoi en attente, Création en attente, Modification en attente ; à ne pas confondre avec le statut En attente.

## Problème

Sur le téléphone, la fiche d'une action est en lecture seule, même avec du réseau. Pendant un atelier chez un client, un BA ne peut ni passer une action à « Terminée », ni reporter une échéance, ni corriger un titre : il doit le noter ailleurs et le refaire sur le web. Une action qu'il vient de créer sans réseau ne se corrige pas non plus avant son envoi (HL17).

## Solution

La fiche d'une action devient modifiable sur le téléphone : un bouton « Modifier » la passe en formulaire (titre, statut, échéance, description). Avec du réseau, la modification part aussitôt. Sans réseau, elle attend sur le téléphone, marquée « Modifiée, en attente d'envoi », et part au retour du réseau dans la même file que les créations en attente. Une création en attente se corrige avec le formulaire de la création rapide. La pastille, la feuille « Synchronisation », la fenêtre des refus et les avertissements parlent désormais d'« envois en attente ».

## Récits utilisateur

1. En tant que BA propriétaire ou contributeur d'une initiative, je veux un bouton « Modifier » sur la fiche de mon action, afin de la changer depuis le téléphone.
2. En tant que BA, je veux que la fiche reste en consultation tant que je n'appuie pas sur « Modifier », afin de ne rien changer par mégarde.
3. En tant que BA, je veux changer le titre de mon action, afin de le préciser après un atelier.
4. En tant que BA, je veux choisir le statut parmi tous les statuts d'une action, afin de passer directement une action à « Terminée » ou « Annulée ».
5. En tant que BA, je veux choisir l'échéance dans le calendrier du téléphone, afin de la reporter sans la taper.
6. En tant que BA, je veux effacer l'échéance avec la puce « Sans échéance », afin de retirer une date devenue fausse.
7. En tant que BA, je veux modifier la description, afin de noter ce qui s'est dit.
8. En tant que BA, je veux « Annuler » pour quitter le formulaire, afin de revenir à la fiche sans rien changer.
9. En tant que BA, je veux être averti par « Modification non enregistrée » si je quitte le formulaire avec des changements, afin de ne pas les perdre, comme sur le web.
10. En tant que BA, je veux que « Enregistrer » reste grisé tant que rien n'a changé, afin de ne pas envoyer une modification vide.
11. En tant que BA avec du réseau, je veux que ma modification parte aussitôt et que « Modifications enregistrées. » s'affiche, afin de savoir qu'elle est sur le serveur.
12. En tant que BA avec du réseau, je veux voir la raison d'un refus dans le formulaire, avec mes valeurs gardées, afin de comprendre et de décider.
13. En tant que BA sans réseau, je veux enregistrer ma modification sur le téléphone, avec « Modification enregistrée sur le téléphone ; elle sera envoyée au retour du réseau. », afin de continuer à travailler.
14. En tant que BA dont l'envoi échoue faute de réseau, je veux que la modification soit gardée sur le téléphone comme si j'étais hors ligne, afin de ne rien perdre.
15. En tant que BA, je veux voir la marque « Modifiée, en attente d'envoi » à côté du statut, dans « Mes actions » et sur la fiche, la référence restant devant le titre, afin de savoir ce qui n'est pas encore sur le serveur.
16. En tant que BA, je veux voir dans « Mes actions » et sur la fiche les valeurs que j'ai saisies, et non celles de la dernière synchronisation, afin de travailler sur l'état voulu.
17. En tant que BA, je veux modifier plusieurs fois la même action hors ligne, et qu'une seule modification attende avec l'état final, afin de ne pas multiplier les envois.
18. En tant que BA qui remet toutes les valeurs d'avant, je veux que la modification en attente disparaisse, afin de ne rien envoyer pour rien.
19. En tant que BA, je veux que seuls les champs que j'ai changés partent, afin de ne pas écraser ce qu'un collègue a changé sur d'autres champs.
20. En tant que BA, je veux que mes créations et mes modifications partent ensemble, une par une, dans l'ordre de saisie, au retour du réseau, afin que le serveur les reçoive dans l'ordre où je les ai faites.
21. En tant que BA, je veux que le refus d'un envoi n'arrête pas les suivants, afin que tout le reste parte.
22. En tant que BA, je veux corriger une création en attente avec le formulaire de la création rapide (initiative, titre, statut de départ, tâche BABOK), afin de rattraper une erreur avant son envoi.
23. En tant que BA, je veux choisir un « Statut de départ » dès la création rapide, afin de noter une action déjà en cours ou déjà faite.
24. En tant que BA, je veux que la création corrigée garde sa place dans la file et parte avec les nouvelles valeurs, afin qu'elle soit créée comme je l'ai corrigée.
25. En tant que BA, je veux que la pastille compte ensemble créations et modifications en attente, afin de savoir combien d'envois restent.
26. En tant que BA, je veux voir dans la feuille « Synchronisation » une ligne par envoi en attente, avec « Création » ou « Modification » au-dessus du titre, afin de savoir ce qui reste à partir.
27. En tant que BA, je veux qu'au retour du réseau la fenêtre « {n} envoi refusé » liste ensemble créations et modifications refusées, chacune avec sa référence (s'il y en a une), son titre, son initiative et sa raison, afin de savoir quoi refaire.
28. En tant que BA dont la modification est refusée parce que l'action a été supprimée, je veux le lire clairement, afin de ne pas la chercher.
29. En tant que BA dont le rôle est passé à lecteur, je veux lire que je n'ai plus le droit de modifier les actions de l'initiative, afin de comprendre le refus.
30. En tant que BA, je veux qu'une modification refusée soit abandonnée et que l'action reprenne l'état du serveur, afin que le téléphone dise vrai.
31. En tant que lecteur d'une initiative, je veux voir la fiche sans bouton « Modifier », avec la note « Vous êtes lecteur de cette initiative : cette action se consulte seulement. », afin de comprendre pourquoi je ne peux rien changer.
32. En tant que BA qui consulte en ligne une action d'une initiative archivée, je veux la voir en lecture seule, afin de ne pas tenter une modification que le serveur refuse.
33. En tant que BA qui se déconnecte avec des envois en attente, je veux en connaître le nombre avant de les perdre, afin de décider en connaissance de cause.
34. En tant que BA dont la session a expiré, je veux savoir que mes envois en attente partiront après ma reconnexion, afin d'être rassuré.
35. En tant que BA qui se connecte sur un téléphone gardant les envois en attente d'un autre utilisateur, je veux être averti qu'ils seront effacés, afin de ne rien effacer par mégarde.
36. En tant que BA, je veux que ma modification entre dans l'historique de l'action, à mon nom et à la date où le serveur la reçoit, afin que l'équipe voie qui a changé quoi.
37. En tant que responsable fonctionnelle, je veux que le serveur reste la source de vérité et que le dernier envoi l'emporte champ par champ, comme entre deux utilisateurs du web, afin de ne pas introduire de règle de conflit.

## Décisions

### Modifier une action (tickets 01 et 02)

- **HL36** — **Formulaire** : la fiche d'une action reste en consultation. Un bouton « Modifier » / *"Edit"* dans son en-tête la passe en formulaire : titre, statut, échéance et description, avec « Annuler » et « Enregistrer ». Le formulaire est le même en ligne et hors ligne. Le responsable, l'Epic, la tâche, les techniques et les liens (parties prenantes, besoins, exigences) restent sur le web.
- **HL37** — **Champs** :
  - titre et description : mêmes limites que sur le web (titre obligatoire, 200 caractères au plus ; description de 20 000 caractères au plus), même texte d'erreur que la création rapide ; la description se modifie en texte brut, dans sa forme enregistrée ;
  - statut : en puces, les statuts d'une action, comme sur le web (les cinq statuts par défaut, et ceux qu'ajoute l'administration ; le statut que l'action porte déjà reste proposé, ticket 29 de la phase 2) ;
  - échéance : deux puces, « Sans échéance » et la date. La puce de la date affiche la date, ou « Choisir une date » / *"Pick a date"* s'il n'y en a pas ; un appui ouvre le calendrier d'Android.
- **HL38** — **Enregistrer** reste grisé tant qu'aucun champ ne diffère de l'action affichée. **Annuler**, le ✕ ou le bouton retour avec des changements ouvrent l'alerte « Modification non enregistrée » (« Continuer la saisie », « Abandonner les modifications », « Enregistrer »), comme sur le web et dans la création rapide.
- **HL39** — **Droits** : « Modifier » n'apparaît que si mon dernier rôle connu dans l'initiative est propriétaire ou contributeur, et si l'initiative n'est pas archivée. Pour un lecteur, la fiche affiche la note « Vous êtes lecteur de cette initiative : cette action se consulte seulement. » / *"You are a reader of this initiative: this action is view-only."* Une action d'une initiative archivée (consultable en ligne seulement, HL24) n'a ni bouton ni note : la fiche affiche déjà « Archivée ».
- **HL40** — **Avec du réseau**, la modification part aussitôt. Réussie : « Modifications enregistrées. », retour à la fiche, puis la copie est remplacée (HL4, nouveau moment : après chaque modification réussie). Refusée : la raison s'affiche dans le formulaire, au-dessus des boutons, avec les textes de HL47 ; les valeurs saisies restent ; rien n'est gardé en attente.
- **HL41** — **Sans réseau**, ou si l'envoi échoue faute de réseau (même règle que HL18 : pas de réponse, 401, serveur indisponible ou erreur interne), la modification est gardée sur le téléphone avec « Modification enregistrée sur le téléphone ; elle sera envoyée au retour du réseau. » / *"Change saved on the phone; it will be sent when the network is back."*

### Modification en attente

- **HL42** — Une action porte **au plus une** modification en attente. Elle garde les champs changés par rapport à la dernière synchronisation, avec leur dernière valeur. Une nouvelle modification de la même action s'y fond. Si plus aucun champ ne diffère de la copie, la modification en attente disparaît (question 2).
- **HL43** — Une modification en attente ne s'abandonne pas : on remet soi-même l'ancienne valeur (HL42).
- **HL44** — **Affichage** : dans « Mes actions » et sur la fiche, l'action montre les valeurs de la modification en attente par-dessus celles de la copie (filtres et tri compris). Elle garde sa référence devant le titre et porte, à côté du statut, la marque « Modifiée, en attente d'envoi » / *"Changed, waiting to be sent"* (horloge, couleurs de « En attente d'envoi »). La marque peut côtoyer le statut « En attente » sur la même ligne (décision du 06.12.2026).
- **HL45** — **Avec du réseau, sur une action qui porte encore une modification en attente** (par exemple après un serveur indisponible) : la nouvelle saisie se fond dans la modification en attente, puis la file part (HL46). L'action ne reçoit qu'un envoi, avec l'état final (question 3).

### File des envois en attente (remplace HL19)

- **HL46** — Créations et modifications en attente forment une seule file, les **envois en attente**. Ils partent une par une, dans l'ordre de saisie : une modification garde la place de sa première saisie, même quand une saisie suivante s'y fond. Le refus de l'un n'arrête pas les suivants. La file part au retour du réseau, à l'ouverture de l'application avec du réseau, quand on tire l'écran pour actualiser, et aussitôt après une saisie faite avec du réseau (HL45, HL50) ; la copie n'est remplacée qu'après (HL4).
- **HL47** — **Modification refusée** : elle est abandonnée, l'action reprend l'état du serveur au remplacement de la copie qui suit, et l'avis figure dans la fenêtre des refus (HL52). Raisons :

  | Réponse du serveur | Texte |
  |---|---|
  | Initiative introuvable (accès retiré, ou initiative supprimée) | « Vous n'avez plus accès à l'initiative {initiative}, ou elle a été supprimée. » (inchangé) |
  | Action introuvable dans une initiative dont je suis membre | « Cette action a été supprimée. » / *"This action has been deleted."* |
  | Rôle passé à lecteur | « Vous n'avez plus le droit de modifier les actions de l'initiative {initiative}. » / *"You can no longer edit actions in initiative {initiative}."* |
  | Initiative archivée | « L'initiative {initiative} a été archivée. » (inchangé) |
  | Tout autre refus (par exemple un statut désactivé entre-temps par l'administration) | « Le serveur a refusé cette modification. » / *"The server refused this change."* |

  Une connexion expirée, un serveur indisponible ou une erreur interne ne sont pas des refus (HL18) : la modification reste en attente.
- **HL48** — **Modification concurrente** : seuls les champs changés partent ; le dernier envoi l'emporte, champ par champ ; l'historique de l'action garde les deux modifications. Je suis l'auteur de la modification ; sa date est celle où le serveur la reçoit. Aucune alerte n'en découle autrement que sur le web (les alertes se déduisent de l'état des actions).
- **HL49** — **Action réattribuée ailleurs** avant l'envoi : la modification est acceptée, puis l'action quitte le téléphone au remplacement de la copie, sans avis (HL5).

### Création en attente et statut de départ (remplace le dernier point de HL17)

- **HL50** — **Corriger une création en attente** : sa fiche (HL17) a le même bouton « Modifier ». Il ouvre « Corriger l'action » / *"Correct the action"* : le formulaire de la création rapide rempli avec les valeurs saisies (initiative, titre, « Statut de départ », tâche BABOK), la marque « En attente d'envoi » sous le titre, et « Enregistrer ». La création corrigée garde son identifiant et sa place dans la file, et part avec les nouvelles valeurs ; avec du réseau, la file part aussitôt. Les initiatives proposées suivent HL16 ; l'initiative déjà choisie reste proposée même si elle n'y figure plus, avec le code et le nom de la saisie. Alerte « Modification non enregistrée » comme en HL38. Une création en attente ne se supprime toujours pas.
- **HL51** — **Statut de départ** (question 1) : la création rapide gagne un champ « Statut de départ » / *"Starting status"*, en puces, entre le titre et la tâche, avec les statuts de HL37 ; « À faire » est choisi d'avance. En ligne et hors ligne. L'API accepte un statut à la création d'une action ; sans statut (web, ancien APK), l'action part « À faire », comme aujourd'hui.

### Envois en attente à l'écran (remplace HL22, HL23, HL25, HL26 et HL28 pour les textes)

Les textes, en français et en anglais, sont ceux du [ticket 02](issues/02-maquette-fiche-modifiable.md). Les pluriels s'accordent dans les deux langues ; « envoi » est masculin.

- **HL52** — **Pastille et feuille « Synchronisation »** : le compteur de la pastille compte les envois en attente (créations et modifications), les refus non lus et la nouvelle version (HL22). La feuille liste les envois en attente sous « En attente d'envoi ({n}) », un par ligne, dans l'ordre de la file : « Création » / *"Creation"* ou « Modification » / *"Change"* en petites capitales, puis la référence (pour une modification) et le titre, puis l'initiative.
- **HL53** — **Fenêtre des refus** (HL23) : titre « {n} envoi refusé » / *"{n} item refused"* (« {n} envois refusés » / *"{n} items refused"*). Chaque ligne : « {référence} « {titre} » · {initiative} » (sans référence pour une création), puis la raison (HL20 ou HL47). En bas : « Retour du réseau : {n} envoi effectué. » / *"Back online: {n} item sent."* (« {n} envois effectués. » / *"{n} items sent."*). Elle reste affichée jusqu'à « Compris ».
- **HL54** — **Avertissements** (HL25, HL26, HL28 et HL10, HL11, HL12 appliqués aux modifications comme aux créations) :
  - déconnexion : « {n} envois sont encore en attente. Si vous vous déconnectez maintenant, ils seront perdus. » / *"{n} items are still waiting to be sent. If you sign out now, they will be lost."* ; au singulier « 1 envoi est encore en attente. Si vous vous déconnectez maintenant, il sera perdu. » ; boutons « Se déconnecter et le perdre » / « … et les perdre » ;
  - session expirée : « {n} envois sont en attente : ils partiront après votre reconnexion. » / *"{n} items are waiting to be sent: they will go after you sign in again."* ;
  - autre utilisateur : « Ce téléphone garde {n} envois en attente d'un autre utilisateur. Si vous continuez, ils seront effacés définitivement. » / *"This phone holds {n} items from another user that are waiting to be sent. If you continue, they will be permanently erased."*
- **HL55** — Les envois en attente survivent à la relance de l'application et à la réinstallation de l'APK par-dessus l'ancien (HL31). Le fichier des créations en attente déjà gardé sur un téléphone en 1.6.0 se relit sans perte.

### Distribution

- **HL56** — **Ordre de déploiement** : l'API (statut à la création, code « action supprimée ») est déployée avant la publication de l'APK, qui se valide contre elle (HL34). Un APK 1.6.0 face à la nouvelle API : rien ne change pour lui. Le nouvel APK n'est jamais publié avant l'API qu'il demande.

## Décisions d'implémentation

- **Module commun des envois en attente** (dans `@app/shared`, à partir du module des créations en attente) : un seul état gardé sur le téléphone, la file ordonnée des envois (créations et modifications), et les refus non lus. Fonctions pures, sans React ni réseau :
  - enregistrer une modification (fusion, disparition si plus rien ne diffère de la copie, place de la première saisie) ;
  - corriger une création en attente (identifiant et place gardés) ;
  - prochain envoi, envoi réussi, envoi refusé (avec sa raison) ;
  - suite d'un échec d'envoi : refus et raison, ou reste en attente — une table pour les créations (HL20) et une pour les modifications (HL47) ;
  - actions montrées dans « Mes actions » : copie, modifications en attente par-dessus, créations en attente (HL17, HL44), avec ce qui marque chaque action ;
  - nombre d'envois en attente pour la pastille et les avertissements ;
  - relecture du fichier gardé, y compris celui des créations en attente de la version 1.6.0 (HL55).
- **Modification envoyée** : seulement les champs changés, par la modification d'action existante de l'API (`PATCH` d'une action), qui ne reçoit déjà que les champs fournis.
- **API — action supprimée** : quand l'initiative est accessible au membre mais l'action introuvable, la modification répond 404 avec un code de refus propre, que le téléphone reconnaît. Une initiative introuvable garde son 404 sans code (un non-membre n'apprend rien). Les actions sont supprimées pour de bon : le code ne dit pas qu'une action a existé, seulement qu'elle n'est pas dans cette initiative.
- **API — statut à la création** : le schéma commun de création d'une action accepte un statut facultatif, vérifié comme à la modification (statut actif du type Action) ; sans statut, la valeur par défaut reste « À faire ».
- **Mobile** : la fiche gagne le mode formulaire (HL36 à HL39) ; la création rapide gagne le statut de départ et le mode correction (HL50, HL51) ; « Mes actions », la feuille « Synchronisation », la fenêtre des refus et les avertissements passent aux envois en attente (HL52 à HL54). Le calendrier d'Android vient d'un module natif : ACTA dev est à reconstruire et à réinstaller (voir `mobile/AGENTS.md`).
- **Textes** : nouvelles clés de traduction en français et en anglais pour les textes ci-dessus ; les textes des créations qui parlaient d'« actions » (fenêtre des refus, avertissements) passent aux « envois ». Les textes de refus des créations (HL20) ne changent pas.
- **Aucune migration** ni permission nouvelle : modifier une action reste permis aux propriétaires et contributeurs, comme sur le web.

## Décisions de test

- Un bon test vérifie un comportement visible de l'extérieur (ce qui part, dans quel ordre, ce qui s'affiche, ce qui est refusé), jamais la forme interne de l'état gardé.
- **Module commun des envois en attente** : tests unitaires, comme ceux des créations en attente et de la copie locale existants. Cas à couvrir : fusion de deux modifications, disparition au retour à l'état d'avant, place dans la file après fusion, correction d'une création, ordre mixte créations et modifications, refus de chaque sorte (les deux tables), échec qui n'est pas un refus, valeurs montrées dans « Mes actions », nombre d'envois, relecture d'un fichier de la version 1.6.0, fichier illisible.
- **API** : une nouvelle section de `scripts/tester-roles.sh`, sur le modèle de la section « Création sans doublon » : modification par propriétaire et contributeur, refus au lecteur, refus « initiative archivée », 404 avec le code « action supprimée » pour un membre, 404 sans code pour un non-membre, statut de départ à la création (accepté, refusé s'il est inconnu, « À faire » sans statut).
- **Écrans du mobile** : validation à la main dans ACTA dev, en ligne et en mode avion, comme au premier lot ; pas de nouvel outillage de test d'écran.

## Hors périmètre

- Modifier le responsable, l'Epic, la tâche, les techniques et les liens sur le téléphone (web seulement).
- Abandonner une modification en attente, ou supprimer une création en attente.
- Détecter une modification concurrente.
- Supprimer une action sur le téléphone.
- Mettre le « Statut de départ » dans le formulaire de création du web.
- PowerSync (ADR-0030, ADR-0032).

## Documentation à écrire

- **`docs/guide-mobile.md`** : modifier une action en ligne et hors ligne ; la marque « Modifiée, en attente d'envoi » ; corriger une création en attente ; les envois en attente (créations et modifications) sont perdus à la déconnexion et quand un autre utilisateur se connecte ; une modification refusée est abandonnée.
- **`INSTALL.md`** : rien de nouveau ; l'ordre « API d'abord, APK ensuite » (HL56) est déjà celui de la procédure.
- **`CONTEXT.md`** : l'entrée « Création en attente » dit déjà qu'elle se modifie avant son envoi ; ajouter le « Statut de départ » si l'entrée « Action » en parle.

## Cas limites passés

Chaque règle a été passée à [`docs/agents/cas-limites-du-cadrage.md`](../../docs/agents/cas-limites-du-cadrage.md). Les cas qui s'appliquent sont tranchés ainsi :

| Cas limite | Où c'est tranché |
|---|---|
| Valeur absente | Échéance absente : puce « Sans échéance » (HL37). Statut absent à la création : « À faire » (HL51). Description vide : permise, comme sur le web (HL37). |
| Valeur par défaut vide | Aucune nouvelle variable de `.env`. |
| Effacement | Effacer l'échéance : HL37. Action supprimée avant l'envoi : HL47. Envois en attente perdus à la déconnexion ou à la connexion d'un autre utilisateur : HL54. |
| Retour en arrière | Remettre les valeurs d'avant : HL42. Pas d'abandon : HL43. « Annuler » et l'alerte : HL38. |
| Remplacement d'une valeur en service | Modification concurrente : HL48. Saisie avec du réseau sur une modification en attente : HL45. |
| Rôles | Propriétaire et contributeur modifient, lecteur consulte : HL39. Rôle changé à l'insu du téléphone : HL47. Initiative archivée : HL39 et HL47. Action réattribuée : HL49. |
| Travail en cours | Envoi interrompu : HL41 et HL47 (pas un refus). Copie remplacée après l'envoi : HL46. Création corrigée pendant que la file part : elle garde sa place (HL50). Statut désactivé entre-temps : HL47. |
| Procédures existantes | `INSTALL.md` inchangé ; `docs/guide-mobile.md` à compléter. |
| Information affichée | La marque est sur la ligne de « Mes actions » et sur la fiche (HL44) ; le détail est dans la feuille, ouverte depuis la pastille toujours affichée (HL52). |
| Versions client et serveur | HL56 : API d'abord ; un APK 1.6.0 n'est pas touché ; fichier de la 1.6.0 relu (HL55). |

## Questions tranchées pendant la rédaction (06.12.2026)

1. **Statut de départ** : la création rapide le propose aussi, et l'API l'accepte à la création (HL51).
2. **Retour aux valeurs d'avant** : la modification en attente disparaît (HL42).
3. **Saisie avec du réseau sur une action qui porte une modification en attente** : fusion, puis la file part (HL45).
4. **Vérification** : un seul point de test pour les règles de la file (module commun), plus `tester-roles` pour l'API ; les écrans se valident à la main dans ACTA dev.

## Notes

- Interprétations confirmées le 06.12.2026 : la liste des statuts suit le type Action comme sur le web, y compris ceux qu'ajoute l'administration (HL37) ; une modification garde la place de sa première saisie dans la file (HL46) ; l'initiative d'une création à corriger reste proposée même si elle a quitté la copie (HL50).
- Décision du 06.12.2026 (ticket 04) : la base crée tout ticket dans son statut initial ; sans migration, l'API crée l'action « À faire » puis lui donne aussitôt son statut de départ, dans la même transaction. L'historique, écrit en fin de transaction, ne retient que la création : l'action paraît née dans son statut de départ.

## Tickets

Découpage validé par la responsable le 06.12.2026. Les tickets 03 et 04 sont indépendants ; puis 05 et 06, puis 07 et 08, puis 09.

| Ticket | Règles | Bloqué par |
|---|---|---|
| [03 — File des envois en attente (préparation)](issues/03-file-des-envois-en-attente.md) | HL46, HL52 à HL55 | — |
| [04 — API : statut de départ et refus « action supprimée »](issues/04-api-statut-de-depart-et-action-supprimee.md) | HL47, HL51, HL56 | — |
| [05 — « Statut de départ » dans la création rapide](issues/05-statut-de-depart-dans-la-creation-rapide.md) | HL51 | 03, 04 |
| [06 — Modifier une action avec du réseau](issues/06-modifier-une-action-avec-du-reseau.md) | HL36 à HL40, HL47 | 04 |
| [07 — Modification en attente hors ligne](issues/07-modification-en-attente-hors-ligne.md) | HL41 à HL49, HL52 à HL54 | 03, 06 |
| [08 — Corriger une création en attente](issues/08-corriger-une-creation-en-attente.md) | HL50 | 05 |
| [09 — Guide mobile, APK et déploiement](issues/09-guide-mobile-apk-et-deploiement.md) | HL56 | 07, 08 |
