# Rédiger la spécification et les ADR

Type: task
Status: resolved
Label: wayfinder:task
Blocked by: 01, 02, 03, 04, 05, 06, 07, 09, 10, 11

## Question

Rassembler les décisions de la carte dans `.scratch/assistant-orientation/spec.md`, faire relire et valider par la responsable fonctionnelle, et proposer les nouveaux ADR qui remplacent les principes contredits du premier lot (réponse seulement à la demande, confidentialité à l'auteur, demande isolée sans mémoire). Avant, vérifier que les zones floues de la carte sont toutes tranchées ou écartées. Chaque règle passe par `docs/agents/cas-limites-du-cadrage.md`.

## Commentaires

**18.12.2026 — rédaction.** Zones floues de la carte : aucune (vérifié). Chaque décision des tickets 01 à 11 confrontée aux cas limites du cadrage ; dix questions posées à la responsable, toutes recommandations retenues :

- Q1 : l'avis d'orientation passe aussi par l'appel direct d'Ollama ;
- Q2 : une proposition d'Action de même tâche et même technique qu'une action suggérée affichée est retirée par ACTA ;
- Q3 : plafond de données et délai Rapide des demandes (AS32) pour l'avis, les tours et la conclusion ; un thème volumineux fait seulement attendre ;
- Q4 : bornes des réglages de nuit : 00:00 à 23:59, 0 à 3 tentatives, 5 à 180 minutes ;
- Q5 : sans adresse d'Ollama pour l'API, premier lot seul ;
- Q6 : Ollama injoignable : comme AS38, aucune tentative consommée avant l'envoi ;
- Q7 : tour ou conclusion échoué : séance ouverte, « Renvoyer », tour non compté ;
- Q8 : séance sur initiative archivée ou auteur devenu lecteur : lecture, abandon, effacement ; écartée dans une séance : gardée pour les conclusions suivantes de ce BA ; notes : toutes relues, effacées avec leur séance ;
- Q9 : langue de l'avis : celle du premier propriétaire actif, français à défaut ;
- Q10 : langue de la séance : celle de l'auteur à chaque tour.

Livré pour relecture : [spec.md](../spec.md) (AO1 à AO59), [ADR-0034](../../../docs/adr/0034-avis-d-orientation-partage-produit-la-nuit.md) et [ADR-0035](../../../docs/adr/0035-acta-appelle-ollama-pour-l-orientation-et-la-seance.md), au statut « proposé ». Le ticket se résout à leur validation.

## Réponse

Validé par la responsable fonctionnelle le 18.12.2026, tel quel : la spécification [spec.md](../spec.md) (AO1 à AO59) et les ADR [ADR-0034](../../../docs/adr/0034-avis-d-orientation-partage-produit-la-nuit.md) (avis d'orientation produit la nuit, lu comme un lecteur, partagé avec tous les membres, non effaçable, chiffré pour l'administrateur, trois Réglages d'installation, dernier avis des demandes retiré d'« Actions suggérées ») et [ADR-0035](../../../docs/adr/0035-acta-appelle-ollama-pour-l-orientation-et-la-seance.md) (appel direct d'Ollama pour l'avis et la séance, mémoire tenue par ACTA, guides dans les instructions, API sur le réseau d'Ollama), désormais acceptés. Les points « à confirmer à la relecture » et les textes nouveaux d'AO59 sont validés avec le reste. Destination de la carte atteinte ; suite : découpage en tickets de réalisation à partir du numéro 12.
