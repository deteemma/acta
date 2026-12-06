# Carte : modifier une action sur le mobile, en ligne et hors ligne

Label: wayfinder:map

## Destination

Une `spec.md` du second lot hors-ligne (règles HL36 et suivantes, à la suite de la [spécification du premier lot](../hors-ligne-mobile/spec.md)), prête à découper en tickets, avec un ADR-0032 qui étend la file de l'ADR-0030 aux modifications.

## Notes

- **Domaine** : le mobile d'ACTA (« Mes actions », fiche d'une action, création rapide). Glossaire : `CONTEXT.md` (Envoi en attente, Création en attente, Modification en attente).
- **Skills à consulter** : `grilling` et `domain-modeling` pour chaque échange ; `prototype` pour la maquette. Lire `mobile/AGENTS.md` avant toute question sur Expo.
- **Cadre technique** : ADR-0001 (le serveur est la source de vérité), non négociable. ADR-0030 (copie locale, sans PowerSync) : son point 4 ne parle que des créations ; il ne se modifie pas, l'extension aux modifications passe par l'ADR-0032.
- **Faits constatés le 06.12.2026** :
  - la fiche d'une action est en lecture seule sur le mobile, même en ligne : modifier est une nouvelle fonction du mobile ;
  - l'API modifie une action par `PATCH initiatives/:initiativeId/actions/:actionId`, en ne recevant que les champs changés, sans contrôle de modification concurrente ; chaque modification entre dans l'historique de l'action ;
  - une action supprimée et une initiative inaccessible donnent toutes deux un 404 sans code.

## Décisions prises

- [Modifier une action hors ligne : règles](issues/01-regles-de-modification.md) : échange du 06.12.2026, résumé ci-dessous.
  - Un seul formulaire, en ligne et hors ligne ; statut (les cinq), échéance, titre et description ; propriétaire et contributeur seulement, d'après le dernier rôle connu ; « Modification non enregistrée » comme sur le web.
  - Une modification en attente par action (état final) ; pas d'abandon ; une seule file avec les créations, dans l'ordre de saisie ; seuls les champs changés partent, le dernier envoi l'emporte.
  - Une création en attente se corrige avec le formulaire de la création rapide.
  - Refus : abandon et avis dans la fenêtre « {n} envoi refusé », cinq textes ; code propre pour « action supprimée ».
  - Marque « Modifiée, en attente d'envoi » ; « Envoi en attente » réunit créations et modifications dans la pastille, la feuille et les avertissements.

- [Maquette de la fiche modifiable](issues/02-maquette-fiche-modifiable.md) : variante B (« Consulter, puis « Modifier » ») et textes validés le 06.12.2026 ; le statut « En attente » peut côtoyer la marque sur une même ligne ; maquette sur la branche `prototype/maquette-fiche-modifiable`.

## Zones floues

- Aucune. [Spécification](spec.md) écrite le 06.12.2026 (HL36 à HL56), relue par la responsable ; ADR-0032 accepté et tickets 03 à 09 créés le 06.12.2026.

## Hors périmètre

- **Modifier le responsable, l'Epic, la tâche, les techniques et les liens** (parties prenantes, besoins, exigences) sur le téléphone : sur le web seulement (décision du 06.12.2026).
- **Abandonner une modification en attente** : écarté ; on remet soi-même l'ancienne valeur.
- **Détecter une modification concurrente** : écarté ; le dernier envoi l'emporte, comme entre deux utilisateurs du web.
- **PowerSync** : écarté (ADR-0030, ADR-0032).
