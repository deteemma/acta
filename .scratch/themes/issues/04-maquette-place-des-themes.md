# Maquette : place des thèmes dans l'écran

Type: prototype
Status: resolved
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

## Réponse

Validée par la responsable fonctionnelle le 10.12.2026. Maquette conservée sur la branche jetable `prototype/themes` (commits `9533f1f`, `4d58724`, `cf37234`, à ne pas fusionner) ; les textes de la maquette y sont provisoires (ticket 06).

### Où vivent les thèmes : variante B

1. Les thèmes **s'ajoutent** à l'arborescence, qui reste à gauche (ADR-0021) : pas de remplacement.
2. Le **Parcours** est l'écran d'accueil de l'initiative : choisir une initiative dans le sélecteur l'ouvre. Une entrée « Parcours » se trouve au-dessus de l'arborescence.
3. Le Parcours présente les huit thèmes dans l'ordre, reliés par un fil, chacun avec ses nombres par sorte d'élément ; un thème utilisé a son numéro plein, un thème non utilisé son numéro au trait et « Rien pour l'instant », sans alerte. Sous la liste : ce qui est hors des thèmes, avec ses nombres et un lien.
4. **Liste au passage** (demande du ticket 02, règle 8) : à la souris, le thème survolé montre à côté de la liste ce qui est attendu et ses éléments, chacun cliquable, avec « Ouvrir ce thème » ; au clavier, le thème qui reçoit le focus fait de même ; sur écran tactile ou étroit, un chevron déplie la même liste sous le thème.
5. **Écran d'un thème**, validé tel quel : « Ce qui est attendu de vous » (repliable ; le choix est retenu, pour la personne ou pour le navigateur : à trancher dans la spécification), les tâches BABOK du thème (liens vers le référentiel), puis chaque sorte d'élément avec sa liste et le statut de chaque élément, « Ajouter » et « Ouvrir la liste complète » ; sous les pages, les modèles proposés ; en bas, le thème précédent et le suivant. Le thème 1 renvoie aussi à la fiche de l'initiative et à l'Équipe. Fil d'Ariane : initiative › Parcours.
6. Un élément ouvert depuis un thème garde son fil d'Ariane de l'arborescence (initiative › Exigences › EX-003).

### Tableau de bord

7. Le nœud « Tableau de bord » quitte l'arborescence. Ses onglets deviennent des **onglets du Parcours** : « Thèmes » (le premier, ouvert par défaut), « Tâches BABOK », « Actions suggérées ». Leur contenu ne change pas ; il n'est pas réparti par thème.
8. Ce qui accompagne le tableau de bord le suit : le bouton « Demander à l'assistant » dans l'en-tête et le dernier avis de l'assistant à côté des actions suggérées (décision « Maquette du panneau de l'assistant », point 2).
9. Conséquence : le point 3 de l'ADR-0021 (branches de l'arborescence) change. Un nouvel ADR, qui le remplace sur ce point, est à proposer avec la spécification (ticket 05).

### Bulles d'aide

10. Chaque entrée de la colonne de gauche a une bulle qui dit à quoi elle sert : « Parcours », chaque nœud de l'arborescence, et les entrées du bas (Assistant, Mes actions, Référentiel BABOK, Administration).
11. Pour un élément (partie prenante, besoin, exigence, scénario, ticket, page), la bulle dit ce qu'ouvre le lien et nomme son ou ses thèmes (ex. une exigence : « Thème 5 · Décrire les exigences », « Thème 6 · Faire accepter les exigences »), ou « Hors des thèmes ».
12. Elle ne gêne pas la navigation : elle apparaît après un temps d'arrêt d'environ 0,7 s, à droite de la colonne sans cacher l'arborescence, laisse passer les clics et se ferme au moindre geste (mouvement, clic, défilement, Échap). Au clavier, elle suit le focus ; sur écran tactile, elle n'apparaît pas.
13. Un interrupteur « Bulles d'aide », près du choix de la langue, les désactive. Il vaut pour la personne, sur tous ses appareils, et les réactive au même endroit. Elles sont activées par défaut.
14. Les textes des bulles se rédigent avec ceux des thèmes (ticket 06).

### Choix écartés

- **A**, thèmes à la place de l'arborescence : il aurait fallu remplacer l'ADR-0021, montrer les tickets fermés dans la colonne et ne plus atteindre les listes complètes que depuis un thème.
- **C**, bandeau de thèmes qui filtre l'arborescence.
- Tableau de bord fondu dans les thèmes (couverture et actions suggérées réparties par thème), ou laissé inchangé.
- Bulles réglées par navigateur, ou par l'administration pour toute l'installation.
