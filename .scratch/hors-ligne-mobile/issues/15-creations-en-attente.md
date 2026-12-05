# 15: Créations en attente

**What to build:** Sans réseau, la création rapide garde l'action sur le téléphone comme création en attente. Elle apparaît dans « Mes actions », marquée « En attente d'envoi ». Au retour du réseau, les créations partent dans l'ordre de saisie, sans doublon. Les refus s'affichent dans une fenêtre, jusqu'à « Compris ».

**Blocked by:** 12 — API : création sans doublon, raisons de refus et dernier APK publié ; 14 — Connexion gardée sans réseau

**Status:** done (validé par la responsable fonctionnelle le 05.12.2026)

Règles : [spécification](../spec.md) HL15 à HL21, HL23 ; [ticket 05](05-creation-rapide-hors-ligne.md), dont le point 8 est remplacé par HL20 ; maquette du [ticket 06](06-maquette-etat-hors-ligne.md) ; glossaire « Création en attente ».

- [x] Même formulaire en ligne et hors ligne. Avec du réseau, l'envoi est immédiat et un refus s'affiche dans le formulaire. Sans réseau, ou en cas d'échec faute de réseau, l'action est gardée avec le message « Action enregistrée sur le téléphone… » (HL15).
- [x] Hors ligne, les initiatives proposées sont celles de la copie qui ne sont pas archivées et où mon rôle connu est propriétaire ou contributeur (`canCreateActionIn`). Aucune tâche n'est suggérée hors ligne (HL16).
- [x] Le téléphone donne l'identifiant (UUID) de l'action et garde l'heure de saisie pour l'ordre d'envoi.
- [x] Dans « Mes actions », la création en attente figure à sa place, avec « En attente d'envoi » à la place de la référence (HL17). Sa fiche montre la saisie : initiative (code et nom au moment de la saisie), titre, tâche, statut de départ, moi comme responsable.
- [x] Une création en attente ne se modifie ni ne se supprime (HL17).
- [x] Envoi au retour du réseau, à l'ouverture et au rafraîchissement :
  - une création à la fois, dans l'ordre de saisie, puis remplacement de la copie (HL4, HL19) ;
  - un refus n'arrête pas les suivantes ;
  - un 401 ouvre l'écran de session expirée (ticket 14), et l'envoi reprend après la reconnexion du même utilisateur ;
  - une panne du serveur n'est pas un refus : la création reste en attente (HL18).
- [x] Refus selon la réponse de l'API : les trois textes de HL20, plus le refus générique. L'action refusée quitte le téléphone.
- [x] Fenêtre « {n} action non créée » (HL23) : chaque refus avec « « {titre} » · {initiative} » et sa raison, puis le nombre d'actions envoyées. Elle reste affichée jusqu'à « Compris ». Les refus non lus sont gardés pour le compteur de la pastille (ticket 16).
- [x] Écran de session expirée et fenêtre d'un autre utilisateur : le nombre de créations en attente s'affiche (HL26, HL28).
- [x] Textes en français et en anglais, pluriels accordés.
- [x] Validation dans l'application de développement (HL34) : plusieurs créations en mode avion, retour du réseau, puis un refus provoqué (initiative archivée sur le web entre-temps). Image Docker reconstruite si l'API est touchée.

## Commentaires

### 05.12.2026 — Réalisation

- Règles dans `shared/src/pending-creations.ts` (testées) : ajout, ordre d'envoi, envoyée ou refusée, « Compris », relecture du fichier, classement d'un échec (`sendFailureOutcome` : refus HL20, ou création gardée pour un 401, un 408, un 429, une erreur 5xx ou une absence de réponse), présentation dans « Mes actions » (`pendingActions`).
- Créations gardées dans un fichier à côté de la copie (`mobile/src/pending-store.ts`), envoyées avant chaque remplacement de la copie (`phone-data.ts`) : ouverture, retour du réseau, écran tiré, après une création, et reconnexion du même utilisateur.
- Fenêtre des refus : `mobile/src/RefusalsDialog.tsx`.
- Aucun module natif n'est ajouté (`expo-crypto` est déjà dans « ACTA dev ») : « ACTA dev » n'est pas à reconstruire. Pour un essai en mode avion, la variante autonome d'« ACTA dev » est à reconstruire avec ce code. L'API ne change que dans la lecture du nom du jeton, désormais écrite une seule fois dans `shared/` (revue) ; l'image Docker est reconstruite.

Points d'interprétation, confirmés par la responsable le 05.12.2026 :

1. **Ordre d'envoi et panne** : un refus n'arrête pas les suivantes (HL19), mais une création qui reste en attente (serveur en panne, session expirée, réseau perdu en cours d'envoi) arrête l'envoi. Les suivantes attendent avec elle, pour garder l'ordre de saisie.
2. **Formulaire avec du réseau, serveur en panne** (erreur 5xx) : l'action est gardée sur le téléphone, comme un échec faute de réseau (HL18), avec le même message.
3. **Pluriels déduits** des textes au singulier du ticket 06 : « {n} actions non créées » et « Retour du réseau : {n} actions envoyées. » (anglais : *"{n} actions not created"*, *"Back online: {n} actions sent."*).
4. **Nombre d'actions envoyées** dans la fenêtre : celles envoyées depuis le premier refus non lu, jusqu'à « Compris ». La ligne n'apparaît pas si aucune action n'a été envoyée.
5. **Moi comme responsable sans réseau** : le nom de l'utilisateur, lu dans son jeton comme le fait l'API (nom, à défaut identifiant de connexion, et courriel), est gardé avec la connexion sur le téléphone. Une connexion gardée au ticket 14 le reçoit au premier renouvellement avec réseau ; d'ici là, le nom vient de ses actions dans la copie.
6. **Message « Action enregistrée sur le téléphone… »** : le formulaire se ferme sur « Mes actions », où la création figure, et le message s'affiche brièvement en bas de l'écran, comme dans la maquette (situation 3).
7. **Fiche d'une création en attente** : la marque « En attente d'envoi » et le statut de départ « À faire » (statut d'une action à sa création) figurent sous le titre ; la carte donne l'initiative, la tâche et le responsable.
8. **Nouvelle création avec du réseau alors que d'autres attendent encore** (après une panne du serveur) : elle part aussitôt, sans attendre les précédentes, qui partiront au prochain rafraîchissement.
9. **Fenêtre des refus** : le bouton retour d'Android ne la ferme pas ; seul « Compris » la ferme.

### 05.12.2026 — Revue

Corrigé :
- une action déjà dans la copie et encore gardée (envoyée, réponse perdue) portait la marque « En attente d'envoi » au lieu de sa référence ;
- un effacement (déconnexion, autre utilisateur) pendant l'enregistrement d'une création pouvait afficher une erreur dans le formulaire ;
- un envoi en cours pour l'utilisateur précédent retardait celui du nouvel utilisateur jusqu'au rafraîchissement suivant ;
- la lecture du nom dans le jeton est écrite une seule fois, dans `shared/` (`memberFromClaims`), et l'API l'utilise ;
- libellé « code · nom » d'une initiative mis en commun sur le mobile, et quelques noms clarifiés.

Laissé tel quel :
- **403 sans motif** : il signifie « rôle passé à lecteur » (HL20). L'API répond aussi 403 sans motif à une personne qui n'est plus admise (ADR-0026), mais une admission accordée ne se retire pas aujourd'hui : ce cas ne peut pas toucher une création en attente. Si un retrait d'admission venait à exister, il faudrait le distinguer.
- **Ordre d'envoi** : par l'heure de saisie, comme le ticket le demande, et non par l'ordre de la liste ; les deux ne diffèrent que si l'horloge du téléphone est reculée entre deux saisies.

### 05.12.2026 — Validation par la responsable fonctionnelle

- Les neuf points d'interprétation sont acceptés.
- Validé dans la variante autonome d'« ACTA dev », construite avec ce code : créations en mode avion, retour du réseau, refus provoqué par l'archivage d'une initiative sur le web.
- Ticket validé.
