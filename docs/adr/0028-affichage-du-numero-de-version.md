# ADR-0028 — Affichage du numéro de version installé

- **Statut** : accepté
- **Date** : 2026-12-01
- **Origine** : reprise de l'ADR-0030 de l'application mesuraTemporis (29.11.2026), adaptée à ACTA

## Contexte

La responsable fonctionnelle souhaite voir, dans la fenêtre de l'application, quelle version est installée. Le seul numéro de version fiable est l'étiquette de publication (`v1.3.0`, ADR-0009), qui nomme l'image déployée par `deployer.sh`. Une application construite sur un poste de développement n'a pas de numéro : sa version est « local ».

## Décision

- **Emplacement** : dans la barre du haut, en dernier élément à droite (après « Se déconnecter »), sur toutes les tailles d'écran, téléphone compris.
- **Libellé** : « version x », où x est le numéro complet de l'étiquette sans le « v » (ex. « version 1.3.0 »), en français comme en anglais (ADR-0013).
- **Version construite sur le poste** : « version local », dans les deux langues.
- **Qui le voit** : toute personne admise dans l'application. Le numéro n'apparaît ni sur l'accueil avant connexion, ni sur les pages d'attente et de refus d'une Demande d'accès, ni sur la page de connexion Keycloak.
- **Aspect** : petit texte gris discret, non cliquable.
- **Source du numéro** : gravé dans l'image au moment de sa construction depuis l'étiquette, de sorte que le numéro affiché est toujours celui de l'image qui tourne.

## Conséquences

- Le numéro affiché ne peut pas diverger de l'image réellement déployée.
- L'application mobile n'est pas concernée.

> Rappel : un ADR accepté n'est jamais modifié de sa propre initiative. Pour le
> faire évoluer, on propose un nouvel ADR et on attend une validation explicite.
