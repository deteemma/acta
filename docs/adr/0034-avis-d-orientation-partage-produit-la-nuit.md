# ADR-0034 — Avis d'orientation : produit la nuit sans auteur, partagé avec tous les membres

- **Statut** : accepté (validé par la responsable fonctionnelle le 18.12.2026)
- **Date** : 2026-12-18

## Contexte

Au premier lot, l'assistant ne répond qu'à une **demande** d'un membre, et tout
ce qu'il produit est **privé à son auteur**, administrateur compris (AS9,
ADR-0022, ADR-0024, ADR-0025). Il lit l'initiative avec les droits de cet
auteur.

La carte « l'assistant qui oriente le BA » (`.scratch/assistant-orientation/`)
a décidé un **avis d'orientation** produit sans demande, la nuit, et visible de
toute l'équipe (tickets 02 et 04, spécification AO7 à AO20) :

- il n'a pas d'auteur dont il emprunterait les droits ;
- il doit être vu de tous les membres, ce que les fonctions de l'ADR-0024 et
  les règles d'AS9 interdisent pour une production de l'assistant ;
- l'administrateur doit en avoir des chiffres, alors que l'ADR-0025 réserve
  ses chiffres aux demandes et exige un nouvel ADR pour tout autre chiffre ;
- l'heure du passage de nuit et ses tentatives sont des Réglages
  d'installation, alors que l'ADR-0029 fixe la liste de ces réglages ;
- l'ADR-0033 (point 2) place le dernier avis de l'assistant dans l'onglet
  « Actions suggérées », où la maquette met désormais l'avis d'orientation
  (ticket 07, point 3).

Options envisagées pour les droits de lecture : lire avec les droits du
propriétaire (écartée : un avis partagé ne doit rien montrer qu'un lecteur ne
voit pas) ; lire **comme un lecteur** de l'initiative (retenue).

## Décision

1. **Sans demande.** Pour l'avis d'orientation seulement, l'assistant produit un
   avis sans demande : un traitement de fond, le passage de nuit, met en file au
   plus un avis par nuit pour chaque initiative non archivée qui a changé depuis
   son dernier avis réussi. Ces avis passent après les demandes des membres.
2. **Lecture sans auteur.** ACTA lit l'initiative comme un **lecteur** de
   cette initiative, par les règles de `shared/src/roles.ts` et la RLS
   (ADR-0006), et n'y ajoute jamais rien de personnel : ni demande à
   l'assistant, ni séance de questionnement, ni note de séance, ni signal propre
   à une personne. L'avis ne voit jamais plus que ce que voit chaque membre.
3. **Partagé.** L'avis d'orientation est lisible par **tous les membres** de
   l'initiative, lecteurs et parties prenantes invitées compris, et par eux
   seuls. Un membre qui quitte l'initiative ne le voit plus. Seul le traitement
   de fond l'écrit.
4. **Non effaçable.** Personne ne l'efface, administrateur compris. Une
   initiative garde seulement son dernier avis réussi ; il disparaît remplacé
   par le suivant réussi ou supprimé avec l'initiative.
5. **Propositions écartées.** Les marques « Écartée » d'un avis sont visibles de
   tous ceux qui le voient, avec le nom de qui a écarté. La liste des
   propositions écartées de l'initiative (sorte et titre) est tenue par ACTA et
   transmise aux avis suivants.
6. **Chiffres de l'administrateur.** Une nouvelle fonction `SECURITY DEFINER`,
   qui commence par `require_admin()`, livre des agrégats de l'avis
   d'orientation (produits, échoués, durées, dernier passage de nuit, nombre
   d'initiatives traitées) et des séances de questionnement (par guide, version
   et thème), sans jamais une ligne, un identifiant, une personne ni une
   initiative. L'administrateur ne lit aucun avis d'orientation, sauf comme
   membre ordinaire.
7. **Réglages d'installation.** Élargit le périmètre de l'ADR-0029 à trois
   réglages, avec toutes ses règles (valeur du fichier, valeur enregistrée qui
   l'emporte, historique, retour à la valeur du fichier) : l'heure du passage de
   nuit (`ORIENTATION_NIGHTLY_TIME`), le nombre de tentatives d'un avis
   (`ORIENTATION_ATTEMPTS`, 0 désactive l'avis d'orientation) et le délai entre
   deux tentatives (`ORIENTATION_RETRY_DELAY_MINUTES`).
8. **Onglet « Actions suggérées ».** Remplace, dans le point 2 de l'ADR-0033,
   « et le dernier avis de l'assistant » : l'onglet « Actions suggérées » montre
   l'avis d'orientation et les actions suggérées ; le dernier avis des demandes
   n'y figure plus.
9. **Inchangé.** Les demandes à l'assistant et les usages du premier lot restent
   privés à leur auteur (AS9, ADR-0024, ADR-0025) ; la séance de questionnement
   et ses notes aussi.
10. **Vérification.** Une section de `scripts/roles/` vérifie qu'un lecteur lit
    l'avis, qu'un non-membre et l'administrateur non membre ne le lisent pas, et
    qu'aucune demande, séance ni note n'entre dans les données d'un avis.

## Conséquences

- **Positif.**
  - Toute l'équipe voit la même orientation, sans demander.
  - La règle « jamais plus que l'utilisateur » reste vraie pour chaque membre,
    puisque tous les membres voient aujourd'hui les mêmes éléments.
  - Le premier lot ne change pas : sa confidentialité reste entière.
- **Négatif.**
  - Une seconde sorte d'avis, avec ses propres droits, s'ajoute à la base et à
    la RLS.
  - Le serveur travaille la nuit, même sans personne pour lire l'avis.
  - Le nom de qui a écarté une proposition est visible de tous les membres.
- **À surveiller.**
  - Si un jour des éléments ne sont visibles que de certains membres, l'avis
    ne doit pas les lire (point 2) : la lecture « comme un lecteur » devra alors
    être revue.
  - La durée du passage de nuit quand le nombre d'initiatives grandit (ticket
    06 : 10 initiatives tiennent dans la nuit en mode Rapide).

> Rappel : un ADR accepté n'est jamais modifié de sa propre initiative. Pour le
> faire évoluer, on propose un nouvel ADR et on attend une validation explicite.
