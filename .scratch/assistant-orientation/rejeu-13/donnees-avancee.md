## Faits calculés par ACTA

- Date du jour : 25.11.2026
- Date de fin prévue : 15.12.2026, dans 20 jours
- Tickets non fermés en retard :
  - DNF-AC-004 : 46 jours de retard (échéance du 10.10.2026)
  - DNF-AC-005 : 25 jours de retard (échéance du 31.10.2026)
  - DNF-QU-001 : 41 jours de retard (échéance du 15.10.2026)
- Jours depuis le dernier changement de statut des exigences :
  - DNF-EX-001 (Validée) : 53 jours
  - DNF-EX-002 (Validée) : 53 jours
  - DNF-EX-003 (Vérifiée) : 49 jours
  - DNF-EX-004 (Vérifiée) : 49 jours
  - DNF-EX-005 (Vérifiée) : 47 jours
  - DNF-EX-006 (Proposée) : 35 jours
  - DNF-EX-007 (Proposée) : 33 jours
- Tickets par type et par statut :
  - Action : Terminée 3, À faire 1, En cours 1
  - Question : Ouverte 2
  - Risque : Identifié 2
- Tâches BABOK couvertes : 3 sur 30

# Initiative : Dématérialisation des notes de frais (DNF)

- Code : DNF
- Statut : Active
- Approche d’analyse : Prédictive
- Date de début : 01.09.2026
- Date de fin prévue : 15.12.2026
- Propriétaire : Claire Dumont
- Membres : Claire Dumont (Propriétaire), Marc Favre (Contributeur), Sophie Rey (Lecteur)
- Extension Agile : Désactivée

## Parties prenantes

- Hélène Martin — Rôles : Sponsor ; Influence : Fort ; Intérêt : Fort
- Paul Girard — Rôles : Expert métier du domaine ; Influence : Fort ; Intérêt : Fort
- Équipe comptabilité (4 personnes) — Rôles : Utilisateur final ; Influence : Moyen ; Intérêt : Fort
- Nadia Roux — Rôles : Expert métier du domaine ; Influence : Moyen ; Intérêt : Moyen
- Responsables d'équipe (12 personnes) — Rôles : Utilisateur final ; Influence : Moyen ; Intérêt : Moyen

## Besoins

- DNF-BE-001 — Réduire le délai de remboursement des frais aux collaborateurs — Nature : Problème ; Sources : Hélène Martin, Nadia Roux
  Description :
  La Coopérative Les Vergers du Lac compte 380 collaborateurs, dont 210 sur le terrain (vergers, entrepôts, livraisons).
- DNF-BE-002 — Supprimer la ressaisie manuelle des notes par la comptabilité — Nature : Problème ; Sources : Paul Girard, Équipe comptabilité (4 personnes)
- DNF-BE-003 — Disposer de justificatifs conformes pour la révision des comptes — Nature : Problème ; Sources : Paul Girard

## Exigences

- DNF-EX-001 — Saisie d'une note de frais avec photo du justificatif — Type : Exigence de solution (Fonctionnelle) ; Statut : Validée depuis le 02.10.2026 ; Exigence parente : — ; Besoins : DNF-BE-002 ; Sources : Équipe comptabilité (4 personnes)
  Énoncé :
  Le collaborateur saisit une note de frais (date, catégorie, montant TTC, commentaire) et joint la photo du justificatif. La note est enregistrée à l'état « Soumise ».
- DNF-EX-002 — Validation par le responsable d'équipe — Type : Exigence de solution (Fonctionnelle) ; Statut : Validée depuis le 02.10.2026 ; Exigence parente : — ; Besoins : DNF-BE-001 ; Sources : Responsables d'équipe (12 personnes)
  Énoncé :
  Le responsable d'équipe du collaborateur valide ou refuse chaque note soumise. Un refus porte obligatoirement un motif. Le collaborateur est informé de la décision.
- DNF-EX-003 — Contrôle des plafonds par catégorie de dépense — Type : Exigence de solution (Fonctionnelle) ; Statut : Vérifiée depuis le 06.10.2026 ; Exigence parente : — ; Besoins : DNF-BE-002 ; Sources : Paul Girard
  Énoncé :
  Le système refuse la soumission d'une note dont le montant dépasse le plafond de sa catégorie (repas : 35 CHF par personne ; nuitée : 180 CHF ; kilomètre : 0,70 CHF), sauf si le collaborateur saisit une justification.
- DNF-EX-004 — Export des notes validées vers la comptabilité — Type : Exigence de solution (Fonctionnelle) ; Statut : Vérifiée depuis le 06.10.2026 ; Exigence parente : — ; Besoins : DNF-BE-002 ; Sources : —
  Énoncé :
  Chaque nuit, les notes validées sont exportées vers le logiciel comptable.
- DNF-EX-005 — Remboursement dans un délai garanti — Type : Exigence de solution (Non fonctionnelle) ; Statut : Vérifiée depuis le 08.10.2026 ; Exigence parente : — ; Besoins : DNF-BE-001 ; Sources : Hélène Martin
  Énoncé :
  Une note validée est remboursée dans un délai de 15 jours calendaires.
- DNF-EX-006 — Archivage des justificatifs pendant dix ans — Type : Exigence de solution (Non fonctionnelle) ; Statut : Proposée depuis le 20.10.2026 ; Exigence parente : — ; Besoins : DNF-BE-003 ; Sources : Paul Girard
  Énoncé :
  Les justificatifs sont conservés pendant dix ans et restent consultables par la comptabilité.
- DNF-EX-007 — Double validation au-delà de 500 CHF — Type : Exigence de solution (Fonctionnelle) ; Statut : Proposée depuis le 22.10.2026 ; Exigence parente : — ; Besoins : — ; Sources : Hélène Martin
  Énoncé :
  Une note de plus de 500 CHF est validée par le responsable d'équipe puis par la directrice administrative et financière.

## Tickets

- DNF-AC-001 — Action — Planifier l'approche de l'analyse — Statut : Terminée ; Échéance : 15.09.2026 ; Responsable : Claire Dumont ; Tâche BABOK : 3.1 Planifier l'approche de l'analyse métier
- DNF-AC-002 — Action — Identifier les parties prenantes — Statut : Terminée ; Échéance : 22.09.2026 ; Responsable : Claire Dumont ; Tâche BABOK : 3.2 Planifier l'engagement des parties prenantes ; Technique : 10.43 Liste des parties prenantes, carte ou personas
- DNF-AC-003 — Action — Entretiens avec la comptabilité — Statut : Terminée ; Échéance : 30.09.2026 ; Responsable : Marc Favre ; Tâche BABOK : 4.2 Conduire l'élicitation ; Technique : 10.25 Entretiens
- DNF-AC-004 — Action — Atelier avec les responsables d'équipe — Statut : À faire ; Échéance : 10.10.2026 ; Responsable : Claire Dumont ; Tâche BABOK : 4.2 Conduire l'élicitation ; Technique : 10.50 Ateliers de travail
  Description :
  Recueillir les attentes des responsables d'équipe sur la validation des notes.
- DNF-AC-005 — Action — Observer le traitement des notes au service comptable — Statut : En cours ; Échéance : 31.10.2026 ; Responsable : Marc Favre ; Tâche BABOK : 4.2 Conduire l'élicitation ; Technique : 10.31 Observation
- DNF-QU-001 — Question — Le logiciel comptable accepte-t-il un import automatique ? — Statut : Ouverte ; Échéance : 15.10.2026 ; Responsable : Marc Favre
- DNF-QU-002 — Question — Les collaborateurs du terrain ont-ils un téléphone professionnel ? — Statut : Ouverte ; Échéance : — ; Responsable : —
- DNF-RI-001 — Risque — Refus du changement par les responsables d'équipe — Statut : Identifié ; Échéance : — ; Responsable : Claire Dumont
- DNF-RI-002 — Risque — Fin du contrat de maintenance du logiciel comptable au 31.12.2026 — Statut : Identifié ; Échéance : — ; Responsable : —

## Actions suggérées affichées

- R15 — Faire le bilan de l’analyse avant la fin de l’initiative — La date de fin prévue est dans 20 jour(s).
- R10 — Retrouver la source des exigences — 1 exigence(s) sans source.
- R13 — Faire approuver les exigences validées — 2 exigence(s) Validée(s) depuis plus de 14 jours.
- R14:6 — Analyser l'état actuel — Aucune action ne couvre le domaine « Analyse de la stratégie ».
- R14:7 — Spécifier et modéliser les exigences — Aucune action ne couvre le domaine « Analyse des exigences et spécification de la conception ».
- R11 — Vérifier les exigences proposées — 2 exigence(s) Proposée(s) depuis plus de 14 jours.
- R12 — Valider les exigences vérifiées — 3 exigence(s) Vérifiée(s) depuis plus de 14 jours.
- R14:8 — Mesurer les performances de la solution — Aucune action ne couvre le domaine « Évaluation de la solution ».

## Pages (liste, sans leur contenu)

- —

## Tâches du BABOK

- 3.1 Planifier l'approche de l'analyse métier : couverte
- 3.2 Planifier l'engagement des parties prenantes : couverte
- 3.3 Planifier la gouvernance de l'analyse métier : non couverte
- 3.4 Planifier la gestion de l’information de l’analyse métier : non couverte
- 3.5 Identifier les améliorations de performance de l'analyse métier : non couverte
- 4.1 Préparer l'élicitation : non couverte
- 4.2 Conduire l'élicitation : couverte
- 4.3 Confirmer les résultats de l'élicitation : non couverte
- 4.4 Communiquer les informations de l'analyse métier : non couverte
- 4.5 Gérer la collaboration avec les parties prenantes : non couverte
- 5.1 Traçabilité des exigences : non couverte
- 5.2 Maintenir les exigences : non couverte
- 5.3 Prioriser les exigences : non couverte
- 5.4 Évaluer les modifications apportées aux exigences : non couverte
- 5.5 Approuver les exigences : non couverte
- 6.1 Analyser l'état actuel : non couverte
- 6.2 Définir l’état futur : non couverte
- 6.3 Évaluer les risques : non couverte
- 6.4 Définir la stratégie de changement : non couverte
- 7.1 Spécifier et modéliser les exigences : non couverte
- 7.2 Vérifier les exigences : non couverte
- 7.3 Valider les exigences : non couverte
- 7.4 Définir l'architecture des exigences : non couverte
- 7.5 Définir les options de conception : non couverte
- 7.6 Analyser la valeur potentielle et recommander une solution : non couverte
- 8.1 Mesurer les performances de la solution : non couverte
- 8.2 Analyser les mesures de performance : non couverte
- 8.3 Évaluer les limites de la solution : non couverte
- 8.4 Évaluer les limites de l’entreprise : non couverte
- 8.5 Recommander des actions pour augmenter la valeur de la solution : non couverte


## Thèmes du Parcours

- 1. Organiser le travail — Tâches BABOK : 3.1, 3.3, 3.4 — 1 action
- 2. Connaître les parties prenantes — Tâches BABOK : 3.2, 4.5 — 5 parties prenantes · 1 action
- 3. Recueillir l’information — Tâches BABOK : 4.1, 4.2, 4.3, 4.4 — 2 questions · 3 actions
- 4. Comprendre le besoin et fixer le cap — Tâches BABOK : 6.1, 6.2, 6.3, 6.4 — 3 besoins · 2 risques
- 5. Décrire les exigences — Tâches BABOK : 5.1, 5.2, 7.1, 7.4 — 7 exigences
- 6. Faire accepter les exigences — Tâches BABOK : 5.3, 5.4, 5.5, 7.2, 7.3 — 7 exigences
- 7. Choisir la solution — Tâches BABOK : 7.5, 7.6 — Rien pour l’instant
- 8. Mesurer les résultats et faire le bilan — Tâches BABOK : 3.5, 8.1, 8.2, 8.3, 8.4, 8.5 — Rien pour l’instant
