# 12: Créer depuis un thème

**What to build:** Dans l'écran d'un thème, un propriétaire ou un contributeur d'une initiative non archivée ajoute un élément qui y apparaît : une action dont la tâche se choisit parmi celles du thème, un ticket dont le type est déjà choisi, une partie prenante, un besoin ou une exigence ; sous les pages, un bouton par modèle proposé crée une page à partir de ce modèle. Dans « Hors des thèmes », on ajoute un Epic ou une page vierge. Le lecteur et l'initiative archivée n'ont aucun de ces boutons.

**Blocked by:** 11 — L'écran d'un thème et l'écran « Hors des thèmes »

**Status:** ready-for-agent

Règles : [spécification](../spec.md) TH8, TH22 (« Ajouter »), TH23, TH25, TH28, TH42 ; décision d'implémentation « Création depuis un thème ».

- [ ] « Ajouter » / *"Add"* dans chaque section, sauf Scénarios Gherkin et Autres tickets ; jamais pour un lecteur ni dans une initiative archivée (TH22, TH28).
- [ ] Action : la fenêtre de création ne propose que les tâches du thème ; une seule tâche : déjà choisie (TH23).
- [ ] Question, Risque, Décision, Demande de changement : type déjà choisi (TH23).
- [ ] Partie prenante, besoin, exigence : la fenêtre habituelle (TH23).
- [ ] Pages : pas d'« Ajouter » ; « Modèles proposés, aucun n'est obligatoire : » puis un bouton par modèle proposé (TH8), qui ouvre la création d'une page avec ce modèle déjà choisi ; rien au thème 6 tel que livré (TH23).
- [ ] « Hors des thèmes » : « Ajouter » crée un Epic, ou une page vierge (TH25).
- [ ] Après l'enregistrement, l'élément s'ouvre dans l'écran de données ; « Annuler » ou ✕ laisse sur l'écran du thème (TH23).
- [ ] Aucune règle de l'API ne change.
- [ ] Validation à la main : une création de chaque sorte, propriétaire et lecteur, initiative archivée, modèle ajouté par l'administration avec une tâche (proposé dans son thème), modèle désactivé (plus proposé).
