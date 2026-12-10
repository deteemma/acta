# Maquette : place des thèmes dans l'écran

Type: prototype
Status: claimed
Label: wayfinder:prototype
Blocked by: 01, 02

## Question

Sur une maquette jetable du web, où vivent les thèmes ?

- (a) ils **remplacent** l'arborescence de l'initiative (ADR-0021) : un nouvel ADR serait alors nécessaire ;
- (b) ils **s'y ajoutent**, par exemple comme écran d'accueil de l'initiative à la place du tableau de bord, l'arborescence restant à côté ;
- ou une autre variante que la maquette fera apparaître.

La maquette doit montrer, pour un BA novice comme pour un BA expérimenté, comment on choisit un thème, ce qu'il affiche (« ce qui est attendu »), ses chiffres, l'aspect d'un thème utilisé et d'un thème non utilisé (ticket 02 : aucun état, aucun pourcentage), et comment on passe d'un thème aux objets qu'il regroupe. Elle montre aussi où se trouvent les éléments hors des thèmes (ticket 01, règle 6).

Demande de la responsable (10.12.2026) : en passant sur un thème, on voit la liste des éléments qui le composent. La maquette en montre la forme, y compris au clavier et sur un écran tactile, où le survol n'existe pas.

## Avancement

- **10.12.2026** : maquette jetable sur la branche `prototype/themes` (commit `9533f1f`), dans la vraie coque, sur https://acta.localhost (initiative ISSUE14 conseillée, la plus fournie). Une barre en bas de l'écran change de variante (← →) :
  - **0** : l'écran actuel, pour comparer ;
  - **A** : les thèmes **remplacent** l'arborescence : sous le Tableau de bord, les huit thèmes numérotés, avec leurs nombres en seconde ligne ; chaque thème se déplie en sortes d'éléments puis en éléments ; « Hors des thèmes » en dernier ;
  - **B** : le **parcours** devient l'écran d'accueil de l'initiative (entrée « Parcours » au-dessus de l'arborescence, qui reste telle quelle) : les huit thèmes reliés par un fil à gauche, l'aperçu du thème survolé à droite ;
  - **C** : un **bandeau** de thèmes au-dessus de l'écran ; choisir un thème filtre l'arborescence sur son contenu, « Toute l'initiative » la rend entière.
  Communs : un thème utilisé a son numéro plein, un thème non utilisé son numéro au trait et « Rien pour l'instant », sans alerte ; l'écran d'un thème montre « Ce qui est attendu de vous » (repliable, le choix est retenu), ses tâches BABOK, ses éléments par sorte avec leur statut, « Ajouter » et les modèles proposés, puis les thèmes voisins. La liste au passage : survol à la souris ; au clavier, focus sur le thème (A) ou bouton (B, C) ; écran tactile, chevron qui déplie la liste. La case « Comme une initiative neuve » vide l'initiative à l'affichage. Textes « attendu » provisoires (ticket 06) ; interface de la maquette en français seulement.
  En attente du choix de la responsable.
- **10.12.2026** : la responsable retient **B**, avec l'écran du thème tel quel, et demande une **bulle d'aide** sur chaque entrée de l'arborescence de gauche, qui dit à quoi sert le lien sans gêner la navigation. Maquette complétée sur `prototype/themes` (commits `4d58724`, `cf37234`), variante B par défaut : la bulle apparaît après 0,7 s d'arrêt, à droite de la colonne, ne capte jamais la souris et se ferme au moindre geste (mouvement, clic, défilement, Échap) ; au clavier, elle suit le focus ; sur écran tactile, elle n'apparaît pas. Pour un élément, elle nomme aussi son ou ses thèmes (ex. une exigence : thèmes 5 et 6). Textes provisoires. En attente de la validation de la responsable.
