# ADR-0025 — Chiffres globaux de l'assistant pour l'administrateur

- **Statut** : accepté (validé par la responsable fonctionnelle le 29.11.2026)
- **Date** : 2026-11-29

## Contexte

L'onglet « Assistant » de l'administration montre des chiffres globaux sur les
demandes à l'assistant (spécification `.scratch/assistant/spec.md`, AS33) :

- nombre de demandes, en tout et par statut, par usage, par mode de réponse ;
- durée moyenne de traitement par mode, attente moyenne dans la file ;
- nombre d'échecs par raison ;
- demandes En attente et En cours en ce moment ;
- pour les 30 derniers jours et depuis le début.

Or une demande est privée à son auteur, administrateur compris (AS9, AS34,
ADR 0022). La RLS de la migration 0038 ne montre donc aucune demande à
l'administrateur.

Les règles en place ne couvrent pas ce comptage :

- l'ADR 0016 n'admet un comptage hors appartenance que s'il renvoie des nombres
  par élément du référentiel BABOK ;
- l'ADR 0024 dit que « les chiffres de l'administration (AS33, ticket 21) »
  demandent leur propre examen.

Options envisagées :

- **(a)** ouvrir la lecture des demandes à l'administrateur par une politique
  RLS : contraire à AS34, qui ne lui donne accès à aucune demande ;
- **(b)** tenir des compteurs à part, mis à jour à chaque changement de statut :
  ils garderaient une trace des demandes effacées, contraire à AS34 (« une
  demande effacée […] n'y compte plus ») ;
- **(c)** une fonction PostgreSQL dédiée, réservée à l'administrateur, qui ne
  renvoie que des agrégats. Retenue.

## Décision

1. `admin_assistant_statistics(p_recent_days)`, `SECURITY DEFINER`
   (migration 0047), commence par `require_admin()` : elle ne renvoie rien à un
   autre utilisateur.
2. Elle renvoie des **agrégats** des demandes conservées, regroupés par période
   (créées dans les `p_recent_days` derniers jours, ou avant), statut, usage,
   mode et raison d'échec. Chaque ligne porte des nombres de demandes et des
   sommes de durées, en secondes.
3. Elle ne renvoie **jamais** une ligne de demande, un identifiant, un auteur,
   une initiative, une question ni un avis. Aucun regroupement n'est fait par
   personne ni par initiative.
4. La durée de 30 jours est une règle de `@app/shared`
   (`ASSISTANT_STATISTICS_RECENT_DAYS`), transmise à la fonction par l'API. La
   synthèse (totaux, moyennes) se fait dans `@app/shared` (`assistantStatistics`) :
   la durée moyenne de traitement n'y retient que les demandes Répondues
   (décision du 29.11.2026).
5. `scripts/roles/35-administration-de-l-assistant.mjs` vérifie, par l'API et
   en base, que :
   - seul l'administrateur obtient les chiffres ;
   - ils ne portent ni auteur ni initiative ;
   - l'administrateur ne lit toujours aucune demande ;
   - une demande effacée n'y compte plus.

## Conséquences

- L'administrateur connaît l'activité de l'assistant dans toute l'application,
  sans rien voir des demandes.
- Avec très peu d'utilisateurs, un chiffre peut laisser deviner l'activité
  d'une personne : par exemple, une seule demande « Brouillon de scénarios
  Gherkin » dans le mois quand une seule équipe en rédige. Ce risque est
  assumé : AS33 demande ces chiffres, et ils ne nomment personne.
- Les chiffres peuvent baisser, puisqu'une demande effacée ou supprimée avec son
  initiative n'y compte plus (AS34).
- Tout autre chiffre sur les demandes, en particulier par personne ou par
  initiative, demande un nouvel ADR.

> Rappel : un ADR accepté n'est jamais modifié de sa propre initiative. Pour le
> faire évoluer, on propose un nouvel ADR et on attend une validation explicite.
