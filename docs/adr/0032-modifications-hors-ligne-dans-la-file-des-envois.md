# ADR-0032 — Modifications hors ligne du mobile dans la file des envois, sans PowerSync

- **Statut** : accepté (validé par la responsable fonctionnelle le 06.12.2026)
- **Date** : 2026-12-06
- **Étend** : ADR-0030, point 4 (sans le modifier)

## Contexte

L'ADR-0030 a retenu pour le mobile d'ACTA une copie locale des réponses de
l'API, sans PowerSync. Son point 4 ne prévoit d'écriture hors ligne que pour
les créations d'actions. Il annonçait aussi que, si les écritures hors ligne
s'élargissaient un jour (modifier une action), le passage à PowerSync
réécrirait la couche de lecture du mobile.

Le second lot du mobile, cadré le 06.12.2026
(`.scratch/hors-ligne-mobile-modification/`, spécification HL36 à HL56), rend
la fiche d'une action modifiable sur le téléphone, avec et sans réseau. Le
périmètre de ces modifications est étroit :

- quatre champs seulement : statut, échéance, titre et description ;
- seulement mes actions, déjà présentes dans la copie ;
- une modification en attente au plus par action, avec l'état final ;
- pas de détection de modification concurrente : le dernier envoi l'emporte,
  champ par champ, comme entre deux utilisateurs du web ;
- l'API modifie déjà une action en ne recevant que les champs fournis.

Options envisagées :

- **PowerSync** (ADR-0004) : il synchroniserait les écritures, mais ses
  inconvénients relevés par l'ADR-0030 restent entiers (règles de
  synchronisation qui doublent les permissions, compte de réplication qui
  contourne la RLS, service de plus en production). Il réécrirait aussi la
  copie, la file et les écrans livrés en 1.6.0, pour quatre champs.
- **Étendre la file des créations aux modifications** : retenue.

## Décision

1. Les **modifications faites hors ligne** attendent sur le téléphone, comme
   les créations, et partent par l'API au retour du réseau. Le serveur reste
   seul juge des règles métier et des permissions (ADR-0001, ADR-0006).
2. Créations et modifications forment **une seule file**, les envois en
   attente, envoyée une par une dans l'ordre de saisie ; le refus de l'un
   n'arrête pas les suivants.
3. Une action porte **au plus une modification en attente**, qui garde
   seulement les champs changés depuis la dernière synchronisation, avec leur
   dernière valeur. Seuls ces champs partent ; aucun contrôle de version
   n'est ajouté.
4. Le téléphone montre la copie **avec les modifications en attente
   par-dessus**. La copie elle-même reste la dernière réponse de l'API, et
   n'est remplacée qu'après l'envoi de la file (ADR-0030, point 2), ainsi
   qu'après chaque modification réussie.
5. Une **modification refusée** est abandonnée ; l'action reprend l'état du
   serveur au remplacement suivant de la copie, et un avis le signale.
6. **Pas de PowerSync** : la copie locale de l'ADR-0030 est gardée. Le
   calendrier de l'échéance vient d'un module du SDK d'Expo, sans autre
   dépendance native.

## Conséquences

- Les permissions restent définies à un seul endroit, l'API. La modification
  d'une action est déjà couverte par `scripts/tester-roles.sh` ; seul s'ajoute
  le code de refus « action supprimée ».
- Le serveur de production ne change pas, hors l'API : pas de service ni de
  table de plus.
- La file des créations, la création sans doublon et les écrans de l'état
  hors ligne, livrés en 1.6.0, se gardent et s'étendent.
- Une modification faite ailleurs pendant que le téléphone est hors ligne
  peut être écrasée, champ par champ, au retour du réseau. C'est le
  comportement du web entre deux utilisateurs ; l'historique de l'action garde
  les deux modifications.
- La règle « le dernier envoi l'emporte » ne tient que pour des champs
  simples. Si la modification hors ligne s'étend un jour à des listes (liens,
  parties prenantes) ou à d'autres objets que les actions, ou si une
  détection de conflit devient nécessaire, il faudra rouvrir la question
  dans un nouvel ADR, PowerSync compris.

> Rappel : un ADR accepté n'est jamais modifié de sa propre initiative. Pour le
> faire évoluer, on propose un nouvel ADR et on attend une validation explicite.
