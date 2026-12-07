# ACTA mobile — guide d'installation et d'utilisation

ACTA mobile vous permet de consulter vos actions, de les modifier et d'en
noter de nouvelles pendant un atelier, même sans réseau. Tout remonte à ACTA
au retour du réseau.

Ce guide concerne les téléphones **Android**. ACTA mobile n'existe pas pour
l'iPhone pour l'instant.

## 1. Installer ACTA mobile

ACTA mobile ne se trouve pas sur le Play Store. Vous l'installez à partir d'un
fichier, l'APK, à l'adresse que vous a transmise la responsable d'ACTA :
`https://acta.socle-eagtasq.fr/mobile/acta.apk`.

1. Sur le téléphone, ouvrez cette adresse dans le navigateur (Chrome, par
   exemple). Le fichier `acta.apk` se télécharge.
2. Ouvrez le fichier téléchargé (notification de fin de téléchargement, ou
   application « Fichiers », dossier « Téléchargements »).
3. La première fois, Android refuse d'installer une application qui ne vient
   pas du Play Store. Il propose d'ouvrir ses paramètres : autorisez
   l'installation d'applications inconnues **pour cette source** (le
   navigateur ou le gestionnaire de fichiers), puis revenez en arrière. Cette
   autorisation ne se donne qu'une fois.
4. Appuyez sur « Installer ». Si Android affiche un avertissement de sécurité
   sur une application inconnue, choisissez de l'installer quand même.
5. Ouvrez « ACTA » et connectez-vous avec votre compte ACTA habituel. La
   connexion demande du réseau.

Le numéro de la version installée s'affiche en bas de l'écran de connexion. Il
figure aussi dans la feuille « Synchronisation », qui s'ouvre par la pastille
« En ligne » ou « Hors ligne », en haut de l'écran.

### Installer une nouvelle version

Quand une version plus récente est publiée, ACTA mobile l'annonce en bas de
l'écran et dans la feuille « Synchronisation » : « Une nouvelle version d'ACTA
est disponible (…). ». Rien ne vous oblige à l'installer tout de suite :
l'ancienne version continue de fonctionner.

Appuyez sur « Télécharger », puis ouvrez le fichier comme à la première
installation et appuyez sur « Installer » (ou « Mettre à jour »). La nouvelle
version s'installe **par-dessus** l'ancienne : vos actions et vos envois en
attente (section 4) restent sur le téléphone.

**Ne désinstallez pas ACTA mobile** pour installer une nouvelle version : la
désinstallation efface tout ce que garde le téléphone, y compris ce que vous
avez créé ou modifié sans réseau et qui n'est pas encore envoyé.

## 2. Sans réseau

ACTA mobile garde sur le téléphone une copie de vos données, mise à jour
chaque fois qu'il a du réseau : à l'ouverture, au retour du réseau, quand vous
tirez l'écran vers le bas pour actualiser, et après chaque création ou
modification.

**Fonctionne sans réseau :**
- « Mes actions » (les actions dont vous êtes responsable), avec leurs filtres ;
- la fiche d'une action, et sa modification (section 3) ;
- la création rapide d'une action, dans une initiative où vous êtes
  propriétaire ou contributeur ; la tâche se choisit dans le BABOK ;
- la liste de vos initiatives.

Sans réseau, vous voyez vos actions telles qu'elles étaient à la dernière
synchronisation, dont la date figure dans la feuille « Synchronisation », avec
par-dessus ce que vous avez modifié sur le téléphone.

**Demande du réseau :**
- la connexion ;
- la création d'une initiative ;
- les actions des initiatives archivées ;
- la mise à jour de la copie : les changements faits ailleurs n'apparaissent
  qu'au retour du réseau.

Sans réseau, la pastille « Hors ligne » s'affiche en haut de l'écran. La
création d'une initiative et le filtre sur une initiative archivée restent
visibles, mais grisés, avec une phrase d'explication.

## 3. Créer et modifier une action

### Créer une action

« + Action », en bas de l'écran, ouvre la création rapide : initiative, titre,
**statut de départ** et tâche BABOK. Le statut de départ est « À faire »
d'avance ; choisissez-en un autre pour noter une action déjà en cours, ou déjà
faite.

### Modifier une action

La fiche d'une action s'ouvre en consultation. Le bouton « Modifier », en
haut de la fiche, la passe en formulaire : **titre, statut, échéance et
description**. Le responsable, l'Epic, la tâche, les techniques et les liens
se modifient sur le web.

- Le statut se choisit parmi les statuts d'une action, par exemple pour passer
  directement une action à « Terminée ».
- L'échéance a deux puces : « Sans échéance », pour l'effacer, et la date (ou
  « Choisir une date »), qui ouvre le calendrier du téléphone.
- « Enregistrer » reste grisé tant que rien n'a changé. Si vous quittez le
  formulaire avec des changements (« Annuler », ✕ ou retour), ACTA mobile vous
  demande quoi en faire : « Continuer la saisie », « Abandonner les
  modifications » ou « Enregistrer ».

« Modifier » n'apparaît que si vous êtes propriétaire ou contributeur de
l'initiative, et si elle n'est pas archivée. Si vous en êtes lecteur, la fiche
l'indique : « Vous êtes lecteur de cette initiative : cette action se consulte
seulement. »

**Avec du réseau**, la modification part aussitôt : « Modifications
enregistrées. ». Si ACTA la refuse, la raison s'affiche dans le formulaire, et
vos valeurs restent à l'écran.

**Sans réseau** (ou si l'envoi échoue faute de réseau), la modification est
gardée sur le téléphone : « Modification enregistrée sur le téléphone ; elle
sera envoyée au retour du réseau. ». Dans « Mes actions » et sur la fiche,
l'action montre alors vos nouvelles valeurs, avec la marque **« Modifiée, en
attente d'envoi »** à côté du statut.

Vous pouvez modifier plusieurs fois la même action sans réseau : une seule
modification attend, avec le dernier état. Seuls les champs que vous avez
changés partent ; si un collègue a changé entre-temps d'autres champs sur le
web, ses changements sont gardés. Sur un même champ, le dernier envoi
l'emporte. Une modification en attente ne s'annule pas : pour revenir en
arrière, remettez vous-même les anciennes valeurs ; si plus rien ne diffère,
la marque disparaît.

### Corriger une création en attente

Une action créée sans réseau, marquée « En attente d'envoi », se corrige avant
son envoi : le bouton « Modifier » de sa fiche ouvre « Corriger l'action », le
formulaire de la création rapide rempli avec vos valeurs (initiative, titre,
statut de départ, tâche BABOK). Elle garde sa place parmi les envois en
attente et part avec les valeurs corrigées. Une création en attente ne se
supprime pas.

## 4. Les envois en attente

Ce que vous créez ou modifiez sans réseau est **gardé sur le téléphone** : ce
sont les envois en attente. La pastille en haut de l'écran les compte, et la
feuille « Synchronisation » les liste sous « En attente d'envoi », avec
« Création » ou « Modification » au-dessus de chaque titre.

Ils partent tout seuls, un par un, dans l'ordre où vous les avez faits : au
retour du réseau, à l'ouverture d'ACTA mobile avec du réseau, quand vous
tirez l'écran vers le bas pour actualiser, et aussitôt après une création ou
une modification faite avec du réseau. Si vous modifiez avec du réseau une
action qui porte encore une modification en attente, les deux se fondent et
l'action ne reçoit qu'un envoi.

Si ACTA en refuse un entre-temps (accès retiré, initiative archivée, action
supprimée, rôle passé à lecteur…), une fenêtre vous l'indique, avec son titre
et la raison ; les autres partent quand même. Une création refusée est à
recréer. Une **modification refusée est abandonnée** : l'action reprend l'état
qu'elle a dans ACTA ; refaites la modification si elle a encore lieu d'être.

Les envois en attente **sont perdus** dans trois cas :
- vous vous déconnectez (ACTA mobile vous prévient d'abord, avec leur nombre) ;
- un autre utilisateur se connecte sur le même téléphone (ACTA mobile prévient
  aussi) ;
- vous désinstallez ACTA mobile.

Avant de vous déconnecter, attendez donc d'avoir du réseau, et que la feuille
« Synchronisation » indique « Tout est envoyé. ».

## 5. Après plus de 30 jours sans réseau

Votre connexion reste valable sans réseau, mais ACTA mobile doit pouvoir la
renouveler au moins une fois tous les 30 jours. Après plus de 30 jours sans
réseau, l'écran de connexion s'affiche au retour du réseau, avec « Votre
session a expiré ».

Reconnectez-vous **avec le même compte** : vos envois en attente partent
alors, puis vos actions se mettent à jour. Rien n'est perdu.

## 6. Le numéro de version

Le numéro d'ACTA mobile peut être **inférieur** à celui d'ACTA sur le web, par
exemple « version 1.6.0 » sur le téléphone et « version 1.7.0 » sur le web.
C'est normal : une nouvelle version d'ACTA mobile n'est publiée que lorsque le
mobile change. Seul le message « Une nouvelle version d'ACTA est disponible »
vous invite à mettre à jour.
