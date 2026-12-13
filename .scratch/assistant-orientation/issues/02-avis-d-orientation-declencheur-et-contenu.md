# Avis d'orientation : déclencheur et contenu

Type: grilling
Status: resolved
Label: wayfinder:grilling

## Question

L'avis d'orientation situe l'initiative dans le Parcours et désigne le thème sur lequel travailler, pour anticiper (décision du 13.12.2026). Qu'est-ce qui le déclenche (un changement dans l'initiative, une périodicité, l'ouverture du Parcours, autre) et à quelle fréquence au plus ? Que contient-il ? Prend-il la forme d'un **tableau de ce qui est à faire au regard de ce qui peut être suggéré** (piste de la responsable du 13.12.2026), d'un texte, ou des deux ? Comment se distingue-t-il des usages « Faire le point » et « Prochaines étapes » du premier lot, et des actions suggérées par les règles R1 à R15 ? Combien d'avis d'orientation une initiative garde-t-elle ? Quel mode de réponse (rapide, approfondie) ?

Principe contredit : « il répond seulement à la demande » (premier lot). Contrainte : une seule file pour tous, de 2 à 10 minutes par demande sans réflexion.

## Réponse

Décidé avec la responsable fonctionnelle le 13.12.2026 (séance de grilling, Q1 à Q14).

**Termes** (ajoutés à `CONTEXT.md`) : « Avis d'orientation » (`orientation_advice`), « Passage de nuit » (`nightly_run`).

**Déclencheur et fréquence**

1. **Une fois par nuit au plus, par initiative**, et seulement si l'initiative a changé depuis son dernier avis d'orientation réussi. Une initiative nouvelle compte comme changée. Aucun avis pour une initiative archivée. Pas de règle de calendrier : sans changement le week-end, aucun avis n'est produit ; l'avis du vendredi soir est prêt le lundi matin.
2. **Changement** : création, modification ou suppression d'un élément que l'assistant lit pour l'avis (fiche, parties prenantes, besoins, exigences, tickets, actions, liste des pages) ; retenir une proposition en est un. N'en sont pas : écarter une proposition, ouvrir un écran, le seul passage du temps (un retard d'échéance apparu sans changement ne relance rien).
3. **Passage de nuit** : il commence à une heure fixée par un réglage d'installation (ADR-0029), modifiable par l'administrateur, 02 h 00 par défaut, à l'heure de l'installation.
4. **Priorité** : les demandes des BA passent toujours avant les avis d'orientation en attente ; un avis en cours se termine ; les avis non produits le matin se font dans la journée, entre les demandes.
5. **Mode de réponse** : Approfondie.

**Échec et tentatives**

6. **Nombre de tentatives** : réglage d'installation, 1 par défaut (aucune relance). Au-delà de 1, une relance a lieu après un **délai entre deux tentatives**, autre réglage d'installation, 30 minutes par défaut ; la relance attend son tour dans la file, derrière les demandes des BA.
7. **Toutes les tentatives échouées** : le précédent avis reste affiché ; l'initiative est reprise la nuit suivante, puisqu'elle a toujours changé depuis son dernier avis réussi.
8. **Nombre de tentatives à 0** : aucun avis d'orientation n'est lancé (désactivation pour toute l'installation). Les avis existants restent affichés tels quels, leurs propositions restent retenables (ticket 01, point 9).

**Contenu**

9. **Trois parties** :
   - où en est l'initiative dans le Parcours, en 3 à 5 lignes, sans jamais déclarer un thème « fait » (un thème n'a pas d'état) ;
   - **un seul thème** désigné, avec sa raison ;
   - pour ce thème seulement, un **tableau** : à gauche « ce qui est à faire » (ses tâches BABOK, jugées par l'assistant), à droite « ce qui peut être proposé » (propositions de l'assistant, avec « Retenir » et « Écarter », ticket 01).
10. **Actions suggérées (R1 à R15)** : l'assistant les reçoit ; il peut citer une action suggérée dans « ce qui est à faire », jamais la reprendre comme proposition.
11. **Usages du premier lot** : « Prochaines étapes » et « Faire le point » restent inchangés (demandés, privés, texte seul).

**Conservation**

12. Une initiative garde **un seul avis d'orientation**, le dernier réussi : le nouveau remplace le précédent seulement s'il réussit. Les éléments retenus gardent leur mention « proposé par l'assistant » ; les marques « Écartée » disparaissent avec l'avis remplacé.
13. **Sans assistant installé** : aucun avis d'orientation, rien qui l'évoque (AS25). **Initiative archivée** : aucun nouvel avis ; le dernier reste lisible, rien ne s'y retient.

**Renvoyé**

- Les marques « Écartée » perdues au remplacement de l'avis, et le fait de reproposer une proposition écartée : [Questionnement par tours : déroulement](05-questionnement-par-tours-deroulement.md).
- Avec quels droits l'assistant lit l'initiative la nuit, qui voit l'avis, s'il peut être refait à la demande : [Avis d'orientation : visibilité dans l'équipe et droits de lecture](04-avis-d-orientation-visibilite-et-droits.md).
- Temps d'un avis en mode Approfondie, durée du passage de nuit pour toutes les initiatives : [Charge du serveur](06-charge-du-serveur.md).
- Nouvel ADR remplaçant « il répond seulement à la demande » : [Rédiger la spécification et les ADR](08-rediger-la-specification.md).
