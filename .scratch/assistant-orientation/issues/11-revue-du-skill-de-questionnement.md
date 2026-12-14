# Revue et amélioration du skill de questionnement

Type: grilling
Status: resolved
Label: wayfinder:grilling
Blocked by: 10

## Question

L'essai [Essai de l'outil d'agent pour le questionnement](10-essai-de-l-outil-d-agent.md) a décidé que le skill de questionnement est un texte écrit par l'équipe, versé au dépôt, envoyé par ACTA dans les instructions de chaque tour, et amélioré hors de l'application sur validation de la responsable fonctionnelle. Question de la responsable (14.12.2026) : **comment mettre ce skill à l'épreuve tout au long des initiatives**, pour savoir quand et comment l'améliorer ?

À trancher :

- **Ce qui renseigne la revue**, sachant qu'une séance est privée à son auteur, administrateur compris (ticket 05, point 2) : chiffres globaux sans contenu (comme ceux de l'administrateur au ticket 04 : séances ouvertes, abandonnées, nombre de tours, propositions retenues ou écartées), avis du BA à la fin d'une séance, séance partagée volontairement par son auteur, séances d'essai sur des initiatives fictives, ou autre ?
- **Qui fait la revue et à quel rythme** : à la demande, à intervalle fixe, à un seuil (par exemple trop de propositions écartées) ?
- **Un skill ou plusieurs** : un seul skill pour les huit thèmes, ou une partie propre à chaque thème ?
- **Version du skill** : une séance en cours garde-t-elle le texte avec lequel elle a commencé ? La version du skill est-elle notée sur la séance ou sur les propositions, pour comparer avant et après une amélioration ?
- **Avis d'orientation** : peut s'appuyer sur un skill de l'équipe (ticket 05, point 16) ; la même revue s'applique-t-elle ?

## Réponse

Décidé avec la responsable fonctionnelle le 14.12.2026 (séance de grilling, Q1 à Q11), toutes les recommandations retenues.

**Terme** (ajouté à `CONTEXT.md`) : « Guide de l'assistant » (`assistant_guide`), nom du « skill de l'équipe ».

**Le guide**

1. **Deux guides** : un pour le questionnement, un pour l'avis d'orientation (Q4, Q5).
2. **Structure** : une partie commune (déroulement, ton, vouvoiement, règles de tours) et une partie par thème du Parcours ; une séance n'envoie que la partie commune et celle de son thème (Q2).
3. **Langue** : écrit en français seulement, avec la consigne de répondre dans la langue de l'installation (ADR-0013) (Q10).
4. **Version** : notée sur chaque tour, chaque conclusion et chaque avis d'orientation ; chaque proposition porte la version qui l'a produite. Une séance commencée avant une mise à jour continue avec le nouveau texte ; l'ancien reste dans l'historique du dépôt, pas dans l'application (Q3).
5. **Avis d'orientation** : son guide a la même structure et suit la même revue (Q4).

**La revue**

6. **Ce qui la renseigne** : des chiffres globaux sans contenu (séances ouvertes, abandonnées, conclues ; nombre moyen de tours ; conclusions demandées par le BA ou décidées par l'assistant ; propositions retenues, écartées, en attente, par sorte) et le rejeu d'initiatives fictives. Ni avis libre du BA, ni séance partagée : le caractère privé des séances (ticket 05, point 2) est tenu (Q1).
7. **Chiffres** : dans l'écran de l'administrateur, à côté de ceux de l'avis d'orientation (ticket 04), par guide, version et thème, cumulés depuis la mise en service de chaque version ; aucun nom d'initiative ni de BA ; pas de seuil minimal de volume (Q9).
8. **Initiatives fictives** : deux, versées au dépôt : une jeune (« Déclaration de sinistre automobile en ligne », ticket 10) et une avancée, la plupart des thèmes entamés. Claude rejoue seul l'avis d'orientation avant et après un changement et montre les deux avis côte à côte ; pour le questionnement, la responsable joue le BA sur le thème touché (Q8).
9. **Qui** : Claude prépare (chiffres, rejeu, amélioration rédigée) ; la responsable juge les séances rejouées, valide ou refuse ; le changement est versé au dépôt comme un changement relu (Q6).
10. **Rythme** : à la demande de la responsable et au moins à chaque rétro de fin de lot ; aucun seuil d'alerte calculé par l'application (Q7).
11. **Première version** : rédigée par Claude dans un ticket de réalisation, à partir du skill d'essai du ticket 10 et du BABOK, validée par la responsable après rejeu sur les deux initiatives fictives, avant la mise en service. La spécification fixe les règles du guide (vouvoiement, aucun contenu d'initiative, partie commune et parties par thème, version), pas son texte (Q11).

**Renvoyé** à [Rédiger la spécification et les ADR](08-rediger-la-specification.md) : règles du guide et des chiffres ; remplacement de « aucun skill ni aucun outil » (AS26, AS36) dans le nouvel ADR.
