# 19: Fil de l'assistant et effacement

**What to build:** Une entrée « Assistant » de l'initiative ouvre le fil de toutes les demandes de l'auteur sur cette initiative. L'auteur y pose les usages sans élément, précise un avis et efface ses demandes.

**Blocked by:** 14 — Prochaines étapes et question libre

**Status:** done (validé par la responsable fonctionnelle le 29.11.2026)

Règles : [spécification](../spec.md) AS9, AS12, AS22. Textes au [ticket 08](08-maquette-du-panneau.md).

- [x] Entrée « Assistant » en bas de la colonne de gauche de l'initiative (AS22).
- [x] Fil : toutes les demandes de l'auteur sur l'initiative, de la plus ancienne à la plus récente, alignées à gauche sur la même largeur (AS22).
- [x] Saisie limitée aux usages sans élément (AS22).
- [x] « Reposer en précisant » sur un avis : nouvelle demande pré-remplie, mode repris et modifiable (AS12, AS22).
- [x] « Effacer » une demande, et « Effacer toutes mes demandes de cette initiative », définitivement, après confirmation ; une demande non terminée est d'abord annulée (AS9).
- [x] Effacement aussi depuis l'onglet « Assistant » d'un élément.

## Commentaires

### 29.11.2026 — Réalisation

**Ce qui a été construit.**
- **Entrée « Assistant »** en bas de la colonne de gauche, au-dessus de « Mes actions », pour l'initiative affichée. Elle ouvre le fil, à l'adresse `/initiatives/<id>/assistant-thread`. Le nombre d'avis non lus viendra au ticket 20.
- **Le fil** :
  - en tête : « Vos demandes ne sont visibles que par vous. Chaque demande est traitée seule : l'assistant ne tient pas compte des précédentes. » (texte de la maquette), et le bouton « Effacer toutes mes demandes de cette initiative » ;
  - toutes les demandes de l'auteur sur l'initiative, avec ou sans élément, de la plus ancienne à la plus récente ;
  - pour chacune, l'une sous l'autre et sur la même largeur : la demande (date, mode, usage, éléments, question), puis son statut et sa suite (file, avis ou raison) ;
  - en bas, la saisie : Prochaines étapes, Faire le point, Question libre.
- **« Reposer en précisant »** sous chaque avis, dans le fil et dans les onglets « Assistant » :
  - il ouvre la fenêtre de la demande, pré-remplie (usage, mode, question, éléments), le tout modifiable ;
  - comme « Reposer la question », il n'apparaît plus si l'élément d'origine n'est plus proposé (action fermée, exigence qui n'est plus de solution fonctionnelle, page supprimée).
- **« Effacer »** sous chaque demande, quel que soit son statut, dans le fil et dans les onglets « Assistant » des éléments, après la confirmation du ticket 08.
- **Effacement sans trace** :
  - une demande En attente ou En cours est d'abord annulée : le travail s'arrête chez Hermes et sa session est supprimée ;
  - la base refuse d'effacer une demande non terminée, et n'accepte l'effacement que de l'auteur encore membre de l'initiative (migration 0045) ;
  - les chiffres de l'administration ne la comptent plus (AS34).

**Limites.**
- **Demande effacée juste avant son départ.** L'auteur peut effacer une demande En attente au moment précis où le traitement de fond l'envoie. Les données lues partent alors chez Hermes, puis le travail est arrêté et la session supprimée aussitôt. L'annulation a déjà ce cas (ticket 13).
- **Hermes injoignable au moment de l'effacement.** La session d'une demande En cours effacée ne peut alors pas être supprimée. Elle disparaît au redémarrage de Hermes, ses données étant en mémoire vive (AS36). Aucun nouvel essai n'est fait, puisque la demande n'existe plus.
- **Nombre affiché dans la confirmation.** « Effacer toutes mes demandes » compte les demandes affichées. Une demande posée entre-temps dans un autre onglet du navigateur serait aussi effacée, sans avoir été comptée.

**Vérifications.**
- Passent :
  - `pnpm lint` et `pnpm typecheck` ;
  - `pnpm test` : 522 tests `shared`, 2 tests web, 30 tests du traitement de fond ;
  - `scripts/tester-roles.sh`, avec six nouveaux contrôles :
    - en base, sur l'initiative archivée : l'auteur efface sa demande terminée ; la non terminée est à annuler d'abord ;
    - en base : ni un autre membre, ni l'administrateur, ni l'auteur parti, ni le traitement de fond n'effacent la demande ;
    - par l'API : seule l'autrice efface sa demande, la propriétaire et l'autre membre reçoivent un refus ;
    - par l'API : « tout effacer » emporte aussi la demande En cours, annulée d'abord ;
    - par l'API : demande inconnue, et administrateur non membre.
- Image Docker reconstruite.
- Non vérifié : l'écran dans le navigateur, faute d'accès au navigateur pendant cette session.

**Questions à la responsable fonctionnelle.**
1. **Confirmation pour une seule demande.** Le texte validé est « Effacer définitivement vos 5 demandes sur cette initiative, questions et avis compris ? Ils ne pourront pas être retrouvés. ». Pour une seule demande, il donnerait « vos 1 demandes ». J'ai mis à la place une proposition, à valider ou à corriger : « Effacer définitivement votre demande sur cette initiative, question et avis compris ? Elle ne pourra pas être retrouvée. »
2. **« Effacer » sur une demande non terminée.** La maquette ne montrait « Effacer » que sur une demande terminée ; la spécification (AS9) prévoit d'effacer aussi une demande non terminée, annulée d'abord. Je l'ai donc proposé à tout statut, avec la même confirmation, qui parle de « son avis » même s'il n'y en a pas encore. Cela vous convient-il ?
3. **« Reposer en précisant » depuis le fil.** La maquette pré-remplissait la saisie en bas du fil. Je l'ouvre en fenêtre, comme depuis un onglet : pré-remplir la saisie du fil effacerait sans prévenir ce que vous étiez en train d'écrire. Cela vous convient-il ?
4. **Page supprimée.** « Reposer la question » et « Reposer en précisant » n'apparaissent plus sur une demande dont la page d'origine a été supprimée, comme pour une action fermée. D'accord ?
5. **Traduction anglaise** à relire (`shared/src/i18n.ts`, bloc `en`) : « Ask again with more detail », « Erase », « Erase all my requests on this initiative », les confirmations et « Each request is handled on its own: the assistant does not take previous ones into account. ».

**Réponses de la responsable (29.11.2026).** Les cinq points sont acceptés tels que réalisés :
1. Le texte au singulier est validé.
2. « Effacer » est proposé à tout statut, avec la même confirmation.
3. Depuis le fil, « Reposer en précisant » ouvre la fenêtre de la demande.
4. Sur une demande dont la page d'origine a été supprimée, plus de « Reposer la question » ni de « Reposer en précisant ».
5. La traduction anglaise est relue et acceptée.
