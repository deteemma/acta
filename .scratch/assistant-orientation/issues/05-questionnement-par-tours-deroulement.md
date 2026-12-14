# Questionnement par tours : déroulement

Type: grilling
Status: resolved
Label: wayfinder:grilling
Blocked by: 01, 03

## Question

Le questionnement pose des questions au BA pour faire ressortir ce qui manque à l'initiative, et aboutit à des propositions de contenu (décision du 13.12.2026). Comment démarre-t-il (depuis le Parcours, un thème, l'avis d'orientation) et comment se termine-t-il ? Combien de tours au plus, une question ou un petit groupe à chaque tour ? Le BA peut-il l'interrompre et le reprendre plus tard ? Est-il privé à son auteur ou partagé ?

**Mémoire** : qui garde la continuité d'un tour à l'autre, (a) ACTA, qui garde les échanges de la séance et les renvoie à chaque tour, l'assistant restant sans mémoire propre, ou (b) Hermes, dans sa propre session (ticket 03) ? Une mémoire au-delà d'une séance, ou d'une initiative à l'autre, est-elle voulue (contraire à l'ADR-0022) ? Le déroulement est-il porté par un skill Hermes ou par des instructions écrites dans ACTA, comme au premier lot (AS26) ?

Principe contredit : « demande isolée » (AS1), sans mémoire (ADR-0022, AS36).

**Propositions écartées** (renvoyé par le ticket 01) : l'assistant doit-il éviter de reproposer une proposition écartée, dans la séance ou au-delà ? Le ticket 02 ajoute un cas : l'avis d'orientation est remplacé chaque nuit où l'initiative a changé, et ses marques « Écartée » disparaissent avec lui ; le nouvel avis doit-il en tenir compte ?

## Réponse

Décidé avec la responsable fonctionnelle les 13 et 14.12.2026 (séance de grilling, Q1 à Q25). Recommandations retenues, sauf Q5, Q6 et Q7, où la responsable veut **évaluer le potentiel d'un outil d'agent comme Hermes** (session, mémoire, skills), et Q21, où elle veut le laisser **améliorer ses skills**.

**Termes** (ajoutés à `CONTEXT.md`) : « Séance de questionnement » (`questioning_session`), « Tour de questionnement » (`questioning_turn`), « Conclusion de séance » (`session_conclusion`), « Note de séance » (`session_note`).

**Faits rappelés pendant la séance** (recherche 03) : Hermes ne connaît pas les utilisateurs d'ACTA (une seule clé), sa mémoire et ses skills sont communs à toute l'instance ; son dossier est en mémoire vive (ADR-0023) ; un skill ne se lit qu'avec les outils `skills_list` et `skill_view`. L'**isolement** en jeu n'est pas vers l'extérieur (tout reste sur le serveur) mais **entre utilisateurs d'ACTA** : rien d'une séance privée d'un BA ne doit ressortir chez un autre BA, sur une autre initiative, dans un avis d'orientation, ni chez un membre parti (ADR-0006, Q2).

**Déroulement**

1. **Séance** : un ensemble de tours sur **un seul thème** du Parcours, terminé par une conclusion. Lancée depuis le thème désigné dans l'avis d'orientation ou depuis l'écran de n'importe quel thème (Q1, Q4).
2. **Privée à son auteur**, administrateur compris ; seuls les éléments retenus deviennent visibles de tous, avec la mention « proposé par l'assistant » (Q2).
3. **Qui la lance** : propriétaire ou contributeur, sur une initiative non archivée ; pas un lecteur (Q3).
4. **Tour** : de 1 à 3 questions ; le BA répond à chacune en texte libre ou la laisse sans réponse (Q8).
5. **Au plus 5 tours** de questions, puis la conclusion ; le BA la demande à tout moment ; l'assistant peut conclure plus tôt. Chiffre à corriger si la mesure le demande (Q9).
6. **Conclusion** : courte synthèse et propositions de l'assistant, retenues ou écartées comme au ticket 01 ; aucune proposition dans les tours de questions (Q10).
7. **Mode de réponse fixé** : Rapide pour les tours, Approfondie pour la conclusion ; le BA ne choisit pas (Q11).
8. **Interrompre, reprendre, abandonner** : séance ouverte sans limite de durée ; chaque tour relit l'initiative à jour ; abandon possible, sans conclusion ; au plus une séance ouverte par personne et par initiative (Q12).
9. **File** : un tour ou une conclusion non terminé compte comme la demande non terminée de son auteur ; il passe dans la file comme une demande, avant les avis d'orientation ; prêt, il produit un avis non lu (Q13).
10. **Conservation** : comme une demande (sans limite pour son auteur, masquée s'il n'est plus membre, supprimée avec l'initiative, effaçable par lui définitivement) ; les éléments retenus restent (Q14).

**Continuité, mémoire et skills** (cible, sous réserve de l'essai, point 17)

11. **Pendant la séance**, la continuité est tenue par **l'outil d'agent** (Hermes en premier candidat) : une session par séance, gardée entre les tours (Q5). ACTA garde aussi les tours, pour les afficher et reprendre la séance après un redémarrage de l'outil en les renvoyant une fois (Q19).
12. **Entre les séances**, mémoire **par BA et par initiative**, jamais par BA toutes initiatives confondues ni commune à l'instance (Q6, Q18). Architecture retenue : la session pendant la séance (A) et, entre les séances, des **notes de séance** rédigées par l'assistant à la conclusion, **gardées par ACTA** avec les droits habituels, visibles du BA et effaçables par lui, renvoyées au début de la séance suivante (C) (Q18 bis).
13. **Redémarrage** : la perte de la mémoire propre à l'outil est acceptée pour ce lot (ADR-0023 inchangé) ; l'essai dira si une mémoire durable chez l'outil vaut un nouvel ADR (Q19).
14. **Effacement** : séance effacée, BA parti, initiative supprimée : ACTA fait aussi supprimer par l'outil la session et la mémoire de ce couple BA et initiative ; rien ne survit chez l'outil à ce qu'ACTA a effacé (Q20).
15. **Skills** : le déroulement est porté par des skills écrits par l'équipe, lus par l'outil (Q7). L'outil peut les **améliorer** (Q21), mais chaque amélioration est proposée puis **validée par la responsable fonctionnelle, hors de l'application**, versée au dépôt comme un changement relu, pour survivre aux redémarrages ; elle ne contient jamais le contenu d'une initiative (noms, faits), seulement la façon de questionner ; les skills fournis d'office avec Hermes sont exclus ; tout autre outil reste exclu (Q21 bis, Q24).
16. **Avis d'orientation** : peut s'appuyer sur un skill de l'équipe, jamais sur la mémoire d'une séance (Q22).

**Propositions écartées**

17. **Liste tenue par ACTA** (sorte et titre), depuis le début, sans limite, jamais par la mémoire de l'outil : transmise à chaque nouvel avis d'orientation avec l'instruction de ne pas les reproposer, bien que les marques « Écartée » disparaissent de l'écran avec l'avis remplacé (Q15, Q23).
18. **La conclusion d'une séance** reçoit les propositions de l'avis d'orientation en cours (retenues, écartées, en attente) et la liste du point 17 ; rien d'une séance ne passe dans l'avis d'orientation (Q16).

**Évaluer avant de figer**

19. **Recherche** [Alternatives à Hermes Agent pour le questionnement par tours](09-alternatives-a-hermes-agent.md) : un autre outil répond-il mieux à ces critères (Q25) ? Les décisions ci-dessus sont écrites pour « l'outil d'agent » ; seules les modalités propres à Hermes (validation des écritures `skills.write_approval`, mémoire vive) changeraient.
20. **Essai** [Essai de l'outil d'agent pour le questionnement](10-essai-de-l-outil-d-agent.md), après la recherche : séances réelles sur le serveur, critères de réussite fixés avec la responsable ; isolement, durée, qualité, A contre A + C, reprise après redémarrage, valeur des améliorations de skills. S'il échoue, **repli** : ACTA renvoie l'historique à chaque tour, session supprimée à chaque tour (ADR-0022, point 8, maintenu) (Q17).

**Principes du premier lot remplacés** (nouvel ADR au ticket de rédaction) : « demande isolée » (AS1) et « sans mémoire » (ADR-0022, AS36) pour la séance ; suppression de la session dès l'avis récupéré (ADR-0022, point 8) ; « aucun skill ni aucun outil » (AS26, AS36), remplacé par la lecture et l'amélioration validée des skills de l'équipe.

**Renvoyé**

- Temps d'un tour et d'une conclusion, et coût de l'amélioration des skills dans la file : [Charge du serveur](06-charge-du-serveur.md), après l'essai.
- Place de la séance à l'écran (depuis l'avis et l'écran d'un thème), des notes de séance, des textes : [Maquette](07-maquette.md).
- Nouvel ADR : [Rédiger la spécification et les ADR](08-rediger-la-specification.md).
