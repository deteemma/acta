# Carte : le hors-ligne mobile d'ACTA

Label: wayfinder:map

## Destination

Une `spec.md` du premier lot hors-ligne, prête à découper en tickets. Les deux lignes « à définir » de `CONTEXT.md` (périmètre du hors-ligne, données présentes sur le téléphone) sont remplies. Un ADR est proposé seulement si un vrai arbitrage le justifie.

## Notes

- **Domaine** : le mobile d'ACTA (« Mes actions », fiche d'une action, création rapide, liste des initiatives). Glossaire : `CONTEXT.md`.
- **Skills à consulter** : `grilling` et `domain-modeling` pour chaque ticket d'échange ; `research` pour les recherches ; `prototype` pour les maquettes. Lire `mobile/AGENTS.md` avant toute question sur Expo.
- **Cadre technique** : ADR-0001 (le serveur est la source de vérité, pas de hors-ligne sur le web), non négociable. ADR-0030 (copie locale des réponses de l'API, créations en attente envoyées par l'API, sans PowerSync), qui remplace l'ADR-0004 pour ACTA.
- **Situation de référence** : un atelier chez un client, sans réseau. On consulte ses actions, on en note de nouvelles, et tout remonte au retour du réseau.
- **Cadre fixé au démarrage (04.12.2026, responsable fonctionnelle)** :
  - un premier lot, limité aux fonctions **déjà présentes** sur le mobile ;
  - sur le téléphone : « Mes actions » (celles dont je suis responsable) avec leur fiche complète (parties prenantes, besoins, exigences, description) ; pas les actions des autres membres ;
  - les actions des initiatives archivées restent hors du téléphone ; le filtre qui les affiche reste disponible en ligne seulement ;
  - création rapide d'une action possible hors ligne ; un refus du serveur au retour du réseau abandonne l'action et prévient l'utilisateur ;
  - liste des initiatives consultable hors ligne ; la création d'une initiative reste disponible en ligne seulement ;
  - hors-ligne toujours actif dans l'application, sans option ;
  - tout le contenu local est effacé à la déconnexion ; une initiative quitte le téléphone à la synchronisation suivante si j'en perds l'accès ou si elle est archivée ;
  - ce que l'utilisateur voit de l'état hors ligne se décide sur une maquette.
- **Faits constatés le 04.12.2026** :
  - le mobile fonctionne aujourd'hui en ligne (Expo Go) ; la fiche d'une action y est en lecture seule ;
  - l'ébauche PowerSync du socle n'est pas utilisée et sera retirée d'ACTA (ADR-0030) ;
  - la connexion n'est gardée qu'en mémoire : sans réseau, relancer l'application ramène à l'écran de connexion ;
  - la création rapide propose des tâches selon que l'initiative a déjà des actions ou non (`suggestTasks`, `hasActions`).
- **Règles de CLAUDE.md** : ne jamais inventer de règle de gestion ; les ADR 0001 à 0011 ne se modifient pas, on propose un nouvel ADR.

## Décisions prises

<!-- une ligne par ticket résolu : [titre](lien) : résumé -->

- [Ce que PowerSync permet pour le périmètre retenu](issues/01-capacites-powersync.md) :
  - le périmètre est faisable avec les Sync Streams, qui remplacent les Sync Rules dépréciées de l'ébauche ;
  - les lignes sortent du téléphone à la synchronisation suivante ;
  - la déconnexion efface aussi les créations non remontées ;
  - les permissions sont à reproduire dans les règles et à tester ;
  - à corriger dans tous les cas : création non idempotente dans l'API, 401 traité comme un refus, publication limitée à deux tables, slot de réplication sans limite de disque, compte de réplication qui lit toutes les tables.
- [Options pour installer ACTA mobile sans Expo Go](issues/03-options-d-installation.md) :
  - Android peut se construire sous Windows sans compte, ou par EAS (15 constructions gratuites), puis se distribuer par APK ou par Google Play (25 $) ;
  - l'iPhone exige un compte Apple à 99 $ par an et EAS ;
  - EAS Update évite la plupart des réinstallations ;
  - une construction vise un seul serveur ;
  - vérification Android des APK installés hors magasin en 2027.
- [PowerSync ou copie locale simple pour le premier lot](issues/08-powersync-ou-copie-locale.md) : copie locale simple, décidée dans l'ADR-0030.
  - La copie est remplacée en entier à l'ouverture, au retour du réseau, en tirant l'écran et après chaque création. Elle n'a pas de durée de validité.
  - Elle garde toutes mes actions des initiatives non archivées, tous statuts confondus.
  - L'ébauche PowerSync est retirée d'ACTA. Le serveur ne change pas, et l'application tourne encore dans Expo Go.
- [Règles de session de Keycloak pour un téléphone sans réseau](issues/09-sessions-keycloak-hors-ligne.md) :
  - aujourd'hui, la session tombe après 2 h d'inactivité et au plus après 10 h ;
  - un jeton hors ligne (`offline_access`, déjà permis par le socle) tient 30 jours sans servir, sans maximum par défaut, et se garde dans `expo-secure-store` ;
  - un compte désactivé ne peut plus rafraîchir son jeton ; une admission retirée est refusée par l'API.

- [Comment ACTA mobile arrive sur les téléphones](issues/04-distribution-de-l-application.md) :
  - Android seul, avec une application installée, qui vise le seul serveur de production ;
  - l'APK est construit sur le poste de développement et se télécharge à une adresse publique du serveur ;
  - chaque version se réinstalle et porte le numéro de `deployer.sh`. Le mobile affiche « version x » (nouvel ADR à proposer) et signale sans bloquer qu'une version plus récente existe ;
  - la responsable valide dans Expo Go, puis l'APK avant chaque déploiement ;
  - la clé de signature reste hors du dépôt, et la responsable en garde une sauvegarde. L'identifiant de paquet est `fr.socle_eagtasq.acta_mobile`.
- [Création rapide d'une action hors ligne : règles](issues/05-creation-rapide-hors-ligne.md) (terme du glossaire « Création en attente ») :
  - sans réseau, l'action attend sur le téléphone, marquée « En attente d'envoi », dans « Mes actions » ; elle ne se modifie ni ne s'abandonne ;
  - envoi dans l'ordre de saisie, sans doublon (identifiant donné par le téléphone) ; un 401 ou une panne du serveur n'est pas un refus ;
  - trois raisons de refus avec leurs textes ; l'avis rappelle le titre saisi ;
  - hors ligne, pas de tâche suggérée ; dates du serveur ; aucune alerte possible.
- [Garder la connexion sans réseau](issues/10-connexion-sans-reseau.md) :
  - la connexion survit à la relance grâce à un jeton hors ligne gardé sur le téléphone ; 30 jours au plus sans réseau, valeurs de Keycloak inchangées ;
  - session expirée au retour du réseau : écran de connexion, données gardées mais cachées, envoi après la reconnexion du même utilisateur ;
  - un autre utilisateur qui se connecte efface tout le contenu de l'utilisateur précédent, après avertissement s'il reste des créations en attente.
- [Maquette de l'état hors ligne sur le téléphone](issues/06-maquette-etat-hors-ligne.md) (maquette sur la branche `prototype/maquette-etat-hors-ligne`) :
  - pastille dans l'en-tête quand il y a quelque chose à signaler, qui ouvre une feuille « Synchronisation » (état, dernière synchronisation, créations en attente, version) ;
  - refus dans une fenêtre au retour du réseau, jusqu'à « Compris » ;
  - fonctions disponibles en ligne seulement grisées, avec une phrase d'explication ;
  - avertissement de déconnexion seulement s'il reste des créations en attente ;
  - tous les textes fixés en français et en anglais.
- [Spécification du premier lot hors-ligne](issues/07-specification-premier-lot.md) : [spec.md](spec.md) validée le 04.12.2026 (HL1 à HL35), avec l'[ADR-0031](../../docs/adr/0031-numero-de-version-du-mobile.md) sur le numéro de version du mobile.
  - Un seul texte de refus pour « accès retiré » et « initiative supprimée ».
  - Le mobile se compare au dernier APK publié.
  - Les initiatives archivées gardent leur code et leur nom sur le téléphone.
  - Les explications pour les BA iront dans `docs/guide-mobile.md`.
  - Découpée en tickets de réalisation 11 à 17. **Carte terminée.**

## Zones floues

<!-- vide : la documentation du hors-ligne est passée dans la Spécification du premier lot hors-ligne -->

## Hors périmètre

- **Modifier une action hors ligne** (statut, échéance…) : nouvelle fonction du mobile ; suite possible, décision du 04.12.2026.
- **Créer une initiative hors ligne** : reste en ligne pour éviter les codes en double (décision du 04.12.2026).
- **Nouvelles fonctions du mobile** (pages, tickets, besoins, exigences, assistant) : chantier distinct.
- **Actions des autres membres sur le téléphone** : écarté au démarrage (04.12.2026).
- **Hors-ligne sur le web** : exclu par l'ADR-0001.
- **iPhone, Google Play, EAS Update, autres installations d'ACTA** : écartés du premier lot par [Comment ACTA mobile arrive sur les téléphones](issues/04-distribution-de-l-application.md) ; suites possibles.
- [État du serveur de production pour PowerSync](issues/02-etat-du-serveur.md) : sans objet depuis le choix de la copie locale, qui ne change rien au serveur.
