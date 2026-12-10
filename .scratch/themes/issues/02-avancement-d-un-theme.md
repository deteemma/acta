# Avancement d'un thème

Type: grilling
Status: resolved
Label: wayfinder:grilling
Blocked by: 01

## Question

Un thème a-t-il un état visible (par exemple : à commencer, en cours, fait) ? Si oui, qui le fixe : ACTA par calcul (tâches couvertes, objets présents, statuts des actions), le BA par déclaration, ou les deux ? Un thème « fait » peut-il redevenir « en cours » ? Que voit l'utilisateur de l'avancement du parcours dans son ensemble ?

Repère existant : la « tâche couverte » du glossaire (au moins une action, quel qu'en soit le statut).

## Réponse

Validée par la responsable fonctionnelle le 10.12.2026. Le thème n'est qu'une organisation pour aider l'utilisateur : il ne doit pas ajouter de complexité.

### Règles

1. Un thème n'a pas d'état : ni « En cours », ni « Fait », ni « Non concerné ». Personne n'a rien à déclarer.
2. Un thème est utilisé ou non, et c'est ACTA qui le constate : il est utilisé dès qu'il contient au moins un élément, et redevient non utilisé si le dernier disparaît. La fiche de l'initiative et l'Équipe ne comptent pas : elles existent dès la création.
3. Un thème non utilisé reste visible et ouvert, sans alerte.
4. Un thème affiche un nombre par sorte d'élément, tous statuts confondus (ex. « 4 actions · 6 parties prenantes · 1 page »). Ce nombre est toujours égal à la liste affichée ; le statut de chaque élément se lit dans la liste.
5. Un élément visible dans deux thèmes est compté dans les deux : une première exigence rend utilisés les thèmes 5 et 6.
6. La vue d'ensemble du parcours se limite aux huit thèmes et à leurs chiffres : ni pourcentage, ni barre de progression, ni « 5 thèmes sur 8 ».
7. Les chiffres portent sur toute l'initiative, pas sur le travail de chacun.
8. En passant sur un thème, on voit la liste des éléments qui le composent. La forme se décide sur la maquette (ticket 04).

Conséquence pour les initiatives existantes : leurs thèmes apparaissent utilisés ou non d'après leur contenu, sans rien à faire.

### Choix écartés

- Trois états (« À commencer » et « En cours » calculés, « Fait » déclaré) et la mention « Non concerné » : complexité inutile.
- Compter les seuls tickets ouverts : un thème où tout est terminé afficherait zéro, comme s'il n'avait jamais servi.
- Un pourcentage d'avancement : il laisserait croire qu'il faut utiliser les huit thèmes.
