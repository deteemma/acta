# 08: Module commun des thèmes

**What to build:** Dans `@app/shared`, la définition des huit thèmes et les règles qui disent à quel thème appartient chaque élément d'une initiative, combien chaque thème en contient et comment s'écrivent ses nombres. Côté API, la liste des pages de l'initiative fournit la tâche et le modèle reçus par chaque page à sa création, sans une lecture par page. Rien ne change encore à l'écran.

**Blocked by:** —

**Status:** done (validé par la responsable fonctionnelle le 11.12.2026)

Règles : [spécification](../spec.md) TH1 à TH8, TH10, TH11, TH42 (nombres) ; décisions d'implémentation « Module commun des thèmes » et « Données ».

- [x] Définition des huit thèmes (numéro, nom en français et en anglais, tâches BABOK, sortes d'éléments dans l'ordre d'affichage) et de « Hors des thèmes » (TH1, TH7).
- [x] Thème d'une tâche ; thème d'une action par sa tâche (TH4).
- [x] Thèmes d'un objet selon sa sorte : partie prenante, Question, besoin, Risque, exigence (5 et 6), scénario, Décision (6 et 7), Demande de changement (TH5).
- [x] Thème d'une page par la tâche reçue à sa création ; « Conception » au thème 7, reconnu par l'identifiant du modèle livré ; page sans modèle ou d'un modèle sans tâche hors des thèmes (TH6, TH7).
- [x] Epics et tickets d'un type ajouté par l'administration hors des thèmes (TH7).
- [x] Modèles proposés d'un thème : actifs, de tâche du thème, « Conception » au thème 7 (TH8).
- [x] Éléments d'un thème par sorte, tous statuts confondus, tickets fermés compris ; thème utilisé ou non ; fiche et Équipe non comptées (TH10, TH11).
- [x] Libellé des nombres (« 6 parties prenantes · 4 actions · 1 page », dans l’ordre des sortes du thème), sortes non vides seulement, singulier et pluriel en français et en anglais (TH42).
- [x] API : la liste des pages de l'initiative renvoie, pour chaque page, sa tâche et son modèle d'origine (champs figés à la création) ; aucune autre règle ne change.
- [x] Tests unitaires : cas listés dans « Décisions de test » de la spécification (module commun des thèmes).

## Commentaires

**11.12.2026 — réalisation (Claude).** Module `shared/src/themes.ts` et liste des pages avec `taskId` et `templateId` (commits 434f151 et suivant). Question ouverte pour la responsable : l'ordre des nombres. Le code suit l'ordre d'affichage du thème (TH1), comme la maquette validée et la liste de l'écran (TH11 : « Ce nombre est toujours égal à la liste de l'écran du thème ») ; au thème 2, cela donne « 6 parties prenantes · 4 actions · 1 page », alors que l'exemple de TH11 et de ce ticket écrit « 4 actions · 6 parties prenantes · 1 page ». À confirmer, ou à changer pour un ordre fixe (actions d'abord).

**11.12.2026 — validation (responsable).** Ordre d’affichage des nombres confirmé (ordre des sortes du thème, TH1) ; exemple de TH11 corrigé en conséquence. Ticket validé.
