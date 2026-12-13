# Avis d'orientation : visibilité dans l'équipe et droits de lecture

Type: grilling
Status: resolved
Label: wayfinder:grilling
Blocked by: 02

## Question

L'avis d'orientation est visible des BA de l'équipe (décision du 10.12.2026). Qui le voit exactement (propriétaire, membres, lecteurs, parties prenantes invitées) ? Avec quels droits l'assistant lit-il l'initiative alors qu'aucun auteur ne l'a demandé, sachant qu'il ne voit jamais plus que l'utilisateur (ADR-0006) et que des membres peuvent ne pas voir les mêmes éléments ? Peut-on l'effacer, et qui ? Un membre peut-il demander qu'il soit refait ? Que voit l'administrateur (ADR-0025 : chiffres globaux seulement) ? Que devient-il quand l'initiative change ?

Repère (ticket 02) : l'avis est produit par le passage de nuit, sans auteur ; une initiative n'en garde qu'un, le dernier réussi.

Principe contredit : « conversations privées à leur auteur » (AS9, ADR-0024, ADR-0025). Un nouvel ADR est probablement nécessaire.

## Réponse

Décidé avec la responsable fonctionnelle le 13.12.2026 (séance de grilling, Q1 à Q8, toutes les recommandations retenues).

**Faits relevés avant la séance**

- Tous les membres d'une initiative voient les mêmes éléments : chaque politique RLS de lecture demande le rôle lecteur sur l'initiative (migrations 0001 à 0029), les rôles ne diffèrent qu'en écriture. Seules les demandes à l'assistant sont privées (AS9).
- Une partie prenante invitée est un membre ordinaire, le plus souvent lecteur.
- « BA de l'équipe » est une indication précise du glossaire (`is_team_ba`) ; « visible des BA de l'équipe » (10.12.2026) est précisé au point 1.

**Décisions**

1. **Qui le voit** : tous les membres de l'initiative, propriétaires, contributeurs et lecteurs, parties prenantes invitées comprises (cohérent avec ADR-0006 et le ticket 01, point 8). Un membre qui quitte l'initiative ne le voit plus.
2. **Droits de lecture la nuit** : sans auteur, ACTA lit l'initiative comme un lecteur de cette initiative, et jamais rien de personnel (demandes à l'assistant, signaux propres à une personne). La règle « l'assistant ne voit jamais plus que l'utilisateur » devient, pour l'avis d'orientation : « jamais plus que ce que voit chaque membre de l'initiative ». Si un jour des éléments n'étaient visibles que de certains membres, l'avis ne les lirait pas. Un essai de `scripts/tester-roles.sh` vérifiera qu'aucune demande à l'assistant n'entre dans l'avis.
3. **Effacement** : personne ne l'efface, administrateur compris. Il disparaît seulement remplacé par le suivant réussi, ou supprimé avec l'initiative.
4. **Refaire à la demande** : impossible dans ce lot ; l'avis ne vient que du passage de nuit. Le besoin immédiat passe par « Prochaines étapes » ou le questionnement par tours. À revoir si la mesure de la charge le permet.
5. **Administrateur** : aucun avis d'orientation, ni contenu ni liste, sauf comme membre ordinaire d'une initiative. Dans l'onglet « Assistant », des chiffres globaux en plus : avis produits et avis échoués (30 derniers jours et depuis le début), durée moyenne d'un avis, début et fin du dernier passage de nuit et nombre d'initiatives traitées. Jamais par initiative ni par personne.
6. **Initiative changée après l'avis** : l'avis reste affiché avec sa date de lecture et la mention « L'initiative a changé depuis cet avis » ; si le passage de nuit est actif (tentatives au-dessus de 0), elle ajoute « Un nouvel avis sera préparé la nuit prochaine ».
7. **Signal** : aucun signal « avis non lu », rien dans le compteur global (réservé aux demandes de chacun). L'avis est visible là où la maquette le placera.
8. **Nouvel ADR** (au ticket de rédaction) : pour l'avis d'orientation seulement, il remplace « privé à son auteur » (AS9, ADR-0024, ADR-0025) : partagé avec tous les membres, lu sans auteur selon le point 2, non effaçable, chiffré pour l'administrateur selon le point 5 (nouvelle fonction d'agrégats, ADR-0025 exigeant un nouvel ADR pour tout autre chiffre). Les demandes et usages du premier lot restent privés.

**Renvoyé**

- Une éventuelle réfection à la demande, si la mesure laisse de la marge : [Charge du serveur](06-charge-du-serveur.md).
- La place de l'avis à l'écran : [Maquette](07-maquette.md).
- L'ADR du point 8 : [Rédiger la spécification et les ADR](08-rediger-la-specification.md).
