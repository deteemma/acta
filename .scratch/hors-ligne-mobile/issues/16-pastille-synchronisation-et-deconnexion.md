# 16: Pastille, feuille « Synchronisation » et déconnexion

**What to build:** L'utilisateur voit son état hors ligne. Une pastille dans l'en-tête apparaît dès qu'il y a quelque chose à signaler et ouvre la feuille « Synchronisation ». Une déconnexion avec des créations en attente demande une confirmation.

**Blocked by:** 15 — Créations en attente

**Status:** done (validé par la responsable fonctionnelle le 05.12.2026)

Règles : [spécification](../spec.md) HL22, HL25 ; maquette du [ticket 06](06-maquette-etat-hors-ligne.md), variante B (branche `prototype/maquette-etat-hors-ligne`).

- [x] Pastille à gauche de la langue (HL22) :
  - hors ligne : nuage barré et « Hors ligne » ;
  - en ligne, avec des créations en attente ou un refus non lu : nuage et « En ligne » ;
  - compteur : créations en attente plus refus non lus ;
  - en ligne, sans rien à signaler : pas de pastille.
- [x] Feuille « Synchronisation » :
  - l'état ;
  - « Dernière synchronisation : … » ;
  - la liste des créations en attente, ou « Tout est envoyé. » ;
  - la partie « Application », avec « version x » (« version local » dans l'application de développement), où la nouvelle version s'ajoutera au ticket 17 ;
  - le bouton « Fermer ».
- [x] Un refus reste non lu jusqu'à « Compris » dans sa fenêtre (ticket 15). Ouvrir la feuille ne change rien, comme dans la maquette.
- [x] Déconnexion avec des créations en attente : « Se déconnecter ? », avec leur nombre, et les boutons « Annuler » et « Se déconnecter et les perdre ». Sans création en attente, pas de confirmation (HL25).
- [x] Textes en français et en anglais, tels que fixés au ticket 06, pluriels accordés.
- [x] Validation dans l'application de développement (HL34), en ligne et en mode avion, en suivant les situations de la maquette.

## Commentaires

### 05.12.2026 — Réalisation

- Règle de la pastille dans `shared/src/sync-indicator.ts` (testée) : état, compteur, absence de pastille.
- Pastille et feuille : `mobile/src/SyncSheet.tsx` ; confirmation de déconnexion dans `mobile/App.tsx`.
- « version local » : `APP_VERSION` dans `mobile/src/config.ts`, lu dans `EXPO_PUBLIC_APP_VERSION` que la construction de l'APK posera au ticket 17.
- Aucun module natif ajouté, API inchangée : ni « ACTA dev » ni l'image Docker ne sont à reconstruire. Pour l'essai en mode avion, la variante autonome d'« ACTA dev » est à reconstruire avec ce code.

Points d'interprétation, à confirmer par la responsable :

1. **Dernière synchronisation un autre jour** : la maquette ne montre que « aujourd'hui à 09:12 ». Un autre jour, la date et l'heure s'écrivent comme sur la fiche d'une action : « Dernière synchronisation : 4 décembre 2026 à 18:30 ».
2. **Jamais synchronisé** (connecté, rien encore sur le téléphone) : la ligne « Dernière synchronisation » n'apparaît pas.
3. **Pluriel du bouton de déconnexion** : pour une seule création, « Se déconnecter et la perdre » (*Sign out and lose it*), déduit de « les perdre ».
4. **Titre de la liste** dans la feuille : « En attente d'envoi (2) », comme dans la maquette. Chaque création y figure avec la marque, son titre et son initiative (code · nom).
5. **Refus dans la feuille** : la maquette les listait sous « Refusées par le serveur », mais la fenêtre des refus (ticket 15) reste au-dessus de tout jusqu'à « Compris » : la feuille ne les montre pas, seul le compteur de la pastille les compte.
6. **« Tout est envoyé. »** s'affiche dès qu'aucune création n'attend.
7. **Fermer la feuille** : « Fermer », mais aussi le bouton retour d'Android ou un appui au-dessus de la feuille.
8. **Réseau pas encore connu** à l'ouverture : pas de pastille « Hors ligne » tant que le téléphone ne sait pas s'il a du réseau.
9. **Confirmation de déconnexion** : elle donne le nombre de toutes les créations gardées sur le téléphone, puisque la déconnexion les efface toutes. Toucher hors de la fenêtre ou le bouton retour valent « Annuler », comme pour la fenêtre d'un autre utilisateur. Elle s'applique aussi au bouton « Se déconnecter » de la page d'attente d'admission.

### 05.12.2026 — Revue

Corrigé :
- la feuille restée ouverte pendant une session expirée se rouvrait d'elle-même après la reconnexion : elle se ferme désormais à chaque changement de connexion ;
- le compteur de la pastille utilise les jetons de design (ADR-0018) ;
- l'heure de la dernière synchronisation se formate à côté des autres dates (`formatTime`).

Laissé tel quel :
- la feuille n'est pas tirée d'un composant commun : c'est la seule feuille du bas d'écran du mobile ;
- les refus non lus comptent dans la pastille, mais la fenêtre des refus les couvre jusqu'à « Compris » : en pratique, ce compteur ne montre que les créations en attente (point 5).

### 05.12.2026 — Validation par la responsable fonctionnelle

- Les neuf points d'interprétation sont acceptés.
- Validé dans la variante autonome d'« ACTA dev », construite avec ce code : pastille en ligne et en mode avion, compteur, feuille « Synchronisation », confirmation de déconnexion avec des créations en attente, envoi au retour du réseau, déconnexion sans confirmation.
- Ticket validé.
