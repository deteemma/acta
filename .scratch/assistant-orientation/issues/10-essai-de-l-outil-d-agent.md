# Essai de l'outil d'agent pour le questionnement

Type: prototype
Status: resolved
Label: wayfinder:prototype
Blocked by: 05, 09

## Question

Sur le serveur, avec l'outil d'agent retenu après la recherche [Alternatives à Hermes Agent pour le questionnement par tours](09-alternatives-a-hermes-agent.md) (Hermes Agent en premier candidat), mener des séances de questionnement réelles et décider si la cible du ticket [Questionnement par tours : déroulement](05-questionnement-par-tours-deroulement.md) tient, ou s'il faut passer au repli (historique renvoyé par ACTA à chaque tour, sans session gardée).

À fixer avec la responsable au début du ticket : les critères de réussite. Points à observer au moins :

- qualité des questions et de la conclusion (propositions utiles, sans doublon des propositions de l'avis d'orientation ni des propositions écartées) ;
- durée d'un tour et d'une conclusion, attente dans la file ;
- **isolement** : rien d'une séance d'un BA ne ressort dans la séance d'un autre BA, sur une autre initiative, ni dans un avis d'orientation ; rien ne reste après effacement ;
- comparaison de la session seule (architecture A) et de la session avec les notes de séance gardées par ACTA (A + C) ;
- reprise d'une séance après un redémarrage de l'outil ;
- améliorations de skill proposées par l'outil : valent-elles d'être validées ?

## Réponse

Essai mené le 14.12.2026 avec la responsable fonctionnelle, sur l'assistant de production (Hermes v1.0.0, `batiai/gemma4-26b:iq4`), sur une initiative fictive (« Déclaration de sinistre automobile en ligne ») dont elle jouait le BA. Outillage, réponses et journaux : `.scratch/assistant-orientation/essai-10/` sur la branche jetable `prototype/essai-outil-agent` (97af6c4, jamais fusionnée). Fichiers d'essai effacés du serveur et configuration de l'assistant remise à l'identique le jour même.

**Cadre fixé au début** : Hermes de production ; initiatives fictives, la responsable répond ; témoin : appel direct d'Ollama par l'historique renvoyé à chaque tour ; un tour de questions acceptable dure au plus 3 minutes (hors file) ; grille de qualité par séance : questions pertinentes, au moins deux propositions retenues, aucun doublon avec l'avis d'orientation ni avec les propositions écartées. Partie skills : outils de skills activés en production le temps de l'essai (décision de la responsable), puis configuration remise.

**Constats**

1. **Durées** : tour 1 de 70 à 85 s, tours suivants de 15 à 25 s grâce au cache d'Ollama, **pour Hermes comme pour le témoin** ; conclusion en Approfondie de 15 à 16 min (Hermes 16 min 26 s, témoin 15 min 23 s), environ 5 700 tokens produits, presque tous de réflexion.
2. **Qualité** : séance Hermes (trois tours, conclusion demandée au tour 3) : questions pertinentes, les trois propositions retenues (Action, Question, partie prenante DPO), mais un Risque nommé par le BA manqué et aucune contestation demandée par le BA. Témoin (réponses de la séance Hermes réutilisées) : **aussi bien que Hermes** (jugement de la responsable) ; il reprend davantage les mots du BA et propose le Risque manqué. Aucun doublon dans les deux conclusions.
3. **Note de séance (A contre A + C)** : au premier tour d'une seconde séance, la note fait reprendre le point laissé ouvert (champs et règles du formulaire, EX-002) ; sans elle, la séance repart de zéro. Coût : environ 60 tokens, aucune différence de durée.
4. **Isolement** : interrogé par un second BA sur la même initiative, l'assistant dit ne rien connaître de la séance de l'autre ; aucune mémoire durable chez Hermes.
5. **Effacement** : une session supprimée ne se relit plus par l'API (404), mais **son texte reste dans les fichiers de Hermes** (`state.db`, `state.db-wal`, identifiant dans `cache/prompt_cache_routes.json`) jusqu'au redémarrage. « Rien ne reste après effacement » (ticket 05, point 14) n'est donc pas tenu par la session gardée.
6. **Reprise après redémarrage** : session perdue (ADR-0023) ; les tours renvoyés une fois suffisent, l'assistant reprend exactement là où il était. Hermes prêt 44 s après le redémarrage.
7. **Skills par l'outil** : le skill est bien lu par `skill_view`, mais le tour 1 passe à 190 s (au-delà du seuil ; 8 400 tokens en entrée au lieu de 1 900). Une amélioration demandée passe par `skill_manage`, est mise en attente sans être appliquée (`skills.write_approval`), ne contient aucun fait de l'initiative, prend 390 s, et serait perdue au redémarrage (mémoire vive). L'amélioration proposée (« signaler poliment une réponse hors sujet ») venait d'un artefact de l'essai : **non retenue**.

**Décisions de la responsable (14.12.2026)**

- **(a) Repli, avec Ollama direct** : pendant la séance, ACTA appelle Ollama et renvoie l'historique de la séance à chaque tour ; rien n'est gardé chez l'outil ; Hermes ne sert pas à la séance. Remplace le point 11 du ticket 05 (session tenue par l'outil d'agent) et la piste « repli par Hermes ».
- **(b) Notes de séance gardées par ACTA** (A + C, ticket 05, point 12) : confirmées.
- **(c) Skill de l'équipe** : texte versé au dépôt et envoyé par ACTA dans les instructions de chaque tour ; plus d'amélioration par l'outil ; les améliorations se font hors de l'application, sur validation de la responsable. Remplace le point 15 du ticket 05 pour ce qui touche à l'outil ; le point 13 (redémarrage de l'outil) et la suppression chez l'outil du point 14 deviennent sans objet pour la séance.
- **(d) Durée de la conclusion** (15 à 16 min) : renvoyée au ticket [Charge du serveur](06-charge-du-serveur.md).

**Ouvert par cet essai** : comment le skill de l'équipe est mis à l'épreuve et amélioré au fil des initiatives, sans voir les séances privées : ticket [Revue et amélioration du skill de questionnement](11-revue-du-skill-de-questionnement.md).
