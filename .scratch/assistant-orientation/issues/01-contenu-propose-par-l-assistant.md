# Contenu proposé par l'assistant et retenu par le BA

Type: grilling
Status: resolved
Label: wayfinder:grilling

## Question

L'assistant propose des éléments, et le BA les retient d'un clic : c'est ce geste qui les crée dans ACTA (décision du 13.12.2026). Quelles sortes d'éléments l'assistant peut-il proposer (partie prenante, besoin, exigence, question à poser, risque, action, autre) ? Le BA peut-il modifier une proposition avant de la retenir ? L'élément créé garde-t-il la trace de son origine, comme une action suggérée garde sa suggestion d'origine (`suggestion_key`) ? Qui peut retenir une proposition (lecteur, partie prenante invitée) ? Que devient une proposition écartée ?

Repères : Action suggérée et Écarter une suggestion (`CONTEXT.md`) ; le premier lot a exclu toute modification d'ACTA par l'assistant (`.scratch/assistant/map.md`, Hors périmètre).

## Réponse

Décidé avec la responsable fonctionnelle le 13.12.2026 (séance de grilling, toutes les recommandations retenues).

**Termes** (ajoutés à `CONTEXT.md`) : « Proposition de l'assistant » (`assistant_proposal`), « Retenir une proposition », « Écarter une proposition ». Le mot « suggestion » reste réservé aux règles fixes R1 à R15.

1. **Création seulement.** L'assistant propose des éléments nouveaux, jamais la modification d'un élément existant (reformulation, statut, fermeture).
2. **Six sortes** : partie prenante, besoin, exigence, Question, Risque, Action. Exclues : Décision (arbitrage obtenu), Demande de changement, Epic, pages, scénarios Gherkin, liens.
3. **Avis concernés** : seuls l'avis d'orientation et le questionnement par tours portent des propositions ; les usages du premier lot (dont la question libre) restent du texte seul.
4. **Contenu d'une proposition** : titre, texte (description ou énoncé), et selon la sorte :
   - partie prenante : nom, rôles BABOK, influence et intérêt ;
   - besoin : nature, parties prenantes à l'origine ;
   - exigence : type, besoins auxquels elle répond ou exigence parente, sources ;
   - Question : parties prenantes interrogées ;
   - Risque : probabilité, impact ;
   - Action : tâche BABOK, technique éventuelle.

   Jamais proposés : statut (l'élément part de son statut initial), responsable, échéance, Epic, liens (valeurs par défaut du formulaire).
5. **Justification** : chaque proposition porte une courte justification, affichée dans l'avis, non recopiée dans l'élément créé.
6. **Propositions liées** : une proposition cite un élément existant ou une autre proposition du même avis, jamais celle d'un autre avis. Une fois la proposition citée retenue, le formulaire est prérempli avec l'élément créé ; sinon le champ reste vide.
7. **Retenir** : le clic ouvre le formulaire de création habituel, prérempli ; c'est l'enregistrement qui crée l'élément ; abandonner le formulaire ne crée rien. Cela précise le « d'un clic » du 13.12.2026.
8. **Qui retient** : le même droit que pour créer l'élément à la main (propriétaire ou contributeur), sans droit nouveau. Un lecteur, partie prenante invitée ou non, voit sans retenir ; rien ne se retient sur une initiative archivée.
9. **Initiative changée** : un élément cité supprimé ou devenu invisible laisse le champ vide ; pas de recherche de doublons par ACTA, le BA en juge dans le formulaire ; une proposition reste retenable tant que l'avis est visible (l'avis signale déjà que l'initiative a changé).
10. **Trace d'origine** : l'élément créé garde définitivement, pour tous les membres, la mention fixe et non modifiable « proposé par l'assistant », même si le BA a tout réécrit ; sans lien vers l'avis (qui peut être privé ou effacé). Qui l'a retenu et quand : l'historique de création.
11. **Proposition retenue** : reste affichée dans l'avis, marquée « Retenue » avec un lien vers l'élément (ou « élément supprimé » s'il a disparu) ; elle ne se retient pas une seconde fois.
12. **Proposition écartée** : marquée « Écartée » (par qui, quand) dans cet avis, pour tous ceux qui le voient ; même droit que pour retenir ; on peut revenir sur ce choix.

**Renvoyé** :
- savoir si l'assistant évite de reproposer une proposition écartée (mémoire) : [Questionnement par tours : déroulement](05-questionnement-par-tours-deroulement.md) ;
- un nombre maximal de propositions par avis, si la mesure l'exige : [Charge du serveur](06-charge-du-serveur.md).
