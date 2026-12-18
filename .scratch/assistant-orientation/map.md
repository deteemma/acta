# Carte : l'assistant qui oriente le BA

Label: wayfinder:map

## Destination

Une `spec.md` de l'assistant qui oriente le BA sur le web, validée par la responsable fonctionnelle et prête à découper en tickets de réalisation. Elle couvre l'avis d'orientation automatique et partagé, le questionnement du BA par tours et le contenu proposé par l'assistant. Elle est accompagnée des nouveaux ADR qui remplacent les principes du premier lot qu'elle contredit.

## Notes

- **Domaine** : aide à la décision du BA dans ACTA, selon le cadre BABOK v3. Glossaire : `CONTEXT.md`, sections « Aide à la décision » (Assistant, Demande à l'assistant, Avis de l'assistant, Mode de réponse, Question libre) et « Parcours de l'initiative » (Thème, Parcours).
- **Skills à consulter** : `grilling` et `domain-modeling` pour chaque ticket d'échange ; `research` pour les recherches ; `prototype` pour la maquette.
- **Intention de la responsable (10.12.2026, précisée le 13.12.2026)** :
  - l'assistant oriente le BA pour **anticiper** : un avis d'orientation produit automatiquement, visible des BA de l'équipe, qui situe l'initiative dans le Parcours et désigne le thème sur lequel travailler ;
  - un questionnement du BA par tours, comme une séance de grilling, éventuellement porté par un skill Hermes, qui aboutit à des propositions de contenu ;
  - piste de la responsable : un tableau de bord de ce qui est à faire au regard de ce qui peut être suggéré (tickets 02 et 07).
- **Cadre fixé au démarrage (13.12.2026)** :
  - le web seulement ;
  - le modèle local reste obligatoire ; le renforcement du serveur est une décision possible dans cette carte, si la mesure le justifie (ticket 06) ;
  - l'assistant ne modifie pas ACTA, mais il **apporte du contenu comme un BA** : il propose des éléments, le BA les retient d'un clic, et c'est ce geste qui les crée (ticket 01) ;
  - il ne voit jamais plus que l'utilisateur (ADR-0006) ; une initiative à la fois ; réponses dans la langue d'ACTA ; il complète les règles R1 à R15 sans les remplacer ; Hermes reste invisible pour le BA.
- **Principes du premier lot contredits, à trancher dans les tickets puis par un nouvel ADR si besoin** :
  - « il répond seulement à la demande » : l'avis d'orientation est produit par le passage de nuit (ticket 02, tranché) ;
  - « conversations privées à leur auteur » (AS9, ADR-0024, ADR-0025) : l'avis est partagé avec tous les membres (ticket 04, tranché) ;
  - « demande isolée » (AS1), sans mémoire (ADR-0022, AS36), session supprimée aussitôt (ADR-0022, point 8), « aucun skill ni aucun outil » (AS26, AS36) : la séance de questionnement a une mémoire par BA et par initiative (notes de séance gardées par ACTA) et suit un skill de l'équipe envoyé dans les instructions ; pendant la séance, ACTA appelle Ollama directement en renvoyant l'historique, sans Hermes (tickets 05 et 10, tranchés).
- **Contraintes constatées au premier lot** : de 2 à 10 minutes par demande sans réflexion, de 20 à 25 avec ; une seule file pour tous (`.scratch/assistant/map.md`, ticket 02). Ces chiffres portaient sur `qwen3.5:9b` ; le serveur utilise désormais `batiai/gemma4-26b:iq4` (recherche 03).
- **Cadre technique** : ADR-0022 à 0025 (assistant), ADR-0033 (Parcours en accueil), ADR-0013 (multilingue). Un ADR accepté ne se modifie pas : on en propose un nouveau.
- **Règles de CLAUDE.md** : ne jamais inventer de règle de gestion ; vouvoiement dans tous les textes et dans les instructions au modèle.

## Décisions prises

<!-- une ligne par ticket résolu : [titre](lien) : résumé -->

- [Contenu proposé par l'assistant et retenu par le BA](issues/01-contenu-propose-par-l-assistant.md) : propositions de création seulement (partie prenante, besoin, exigence, Question, Risque, Action), dans l'avis d'orientation et le questionnement ; « Retenir » ouvre le formulaire prérempli, avec le droit de création habituel ; mention « proposé par l'assistant » définitive ; retenue ou écartée, marquée dans l'avis.

- [Avis d'orientation : déclencheur et contenu](issues/02-avis-d-orientation-declencheur-et-contenu.md) : passage de nuit (02 h 00 par défaut, réglage d'installation), au plus un avis par nuit pour une initiative non archivée changée depuis son dernier avis réussi, mode Rapide (ticket 06), après les demandes des BA ; tentatives réglables (1 par défaut, 30 min entre deux, 0 = désactivé) ; trois parties : situation dans le Parcours, un thème désigné, tableau « à faire » / « proposé » pour ce thème ; seul le dernier avis réussi est gardé ; « Prochaines étapes » et « Faire le point » inchangés.

- [Capacités de Hermes pour un questionnement par tours](issues/03-capacites-de-hermes-pour-un-questionnement.md) : la continuité est possible par une session Hermes (contraire à l'ADR-0022, point 8) ou par l'historique renvoyé par ACTA à chaque tour (environ 65 000 tokens, résumé au-delà de 49 000) ; un skill n'est qu'un texte, inutilisable sans les outils exclus, mais envoyable dans les instructions ; un tour court prend de 1 min 30 à 3 min ; le modèle du serveur est désormais `batiai/gemma4-26b:iq4`.

- [Avis d'orientation : visibilité dans l'équipe et droits de lecture](issues/04-avis-d-orientation-visibilite-et-droits.md) : visible de tous les membres, lecteurs et parties prenantes invitées compris ; lu la nuit comme par un lecteur, sans rien de personnel ; ni effaçable ni refait à la demande ; l'administrateur n'en voit aucun mais a des chiffres globaux (produits, échoués, durée, passage de nuit) ; mention « L'initiative a changé depuis cet avis » ; aucun signal « non lu » ; nouvel ADR au ticket 08.

- [Questionnement par tours : déroulement](issues/05-questionnement-par-tours-deroulement.md) : séance privée sur un thème (depuis l'avis d'orientation ou l'écran d'un thème), lancée par propriétaire ou contributeur ; de 1 à 3 questions par tour, 5 tours au plus, puis une conclusion (synthèse et propositions, en Rapide : ticket 06) ; reprise et abandon possibles, même file que les demandes ; continuité tenue par l'outil d'agent (session), mémoire par BA et par initiative en notes de séance gardées par ACTA ; skills de l'équipe améliorables par l'outil avec validation de la responsable ; propositions écartées listées par ACTA et jamais reproposées ; recherche d'alternatives à Hermes puis essai, repli sur l'historique renvoyé par ACTA.

- [Alternatives à Hermes Agent pour le questionnement par tours](issues/09-alternatives-a-hermes-agent.md) : Zep et Letta écartés, Mem0 et Graphiti ne font que la mémoire ; Hermes seul met en attente de validation les améliorations de skills, mais n'apporte à la cible que la session ; candidats TypeScript LangGraph.js, Deep Agents, Mastra ; l'appel direct d'Ollama remplit tous les critères et donne le tour le plus court ; pour l'essai, Hermes est le moins coûteux, avec un témoin (Ollama direct ou LangGraph.js).

- [Maquette de l'avis d'orientation et du questionnement](issues/07-maquette.md) : l'avis dans l'onglet « Actions suggérées » (nom gardé), « à faire » suivi des actions suggérées R1 à R15 à gauche, propositions à droite ; le dernier avis du Parcours (TH17) est supprimé ; « Retenir » ouvre le formulaire habituel prérempli ; la séance s'ouvre en panneau latéral depuis l'écran d'un thème ou depuis l'avis ; textes en français et en anglais (branche `prototype/assistant-orientation`).

- [Essai de l'outil d'agent pour le questionnement](issues/10-essai-de-l-outil-d-agent.md) : Hermes et le témoin Ollama direct font aussi bien l'un que l'autre (tours de 15 à 85 s, conclusion de 15 à 16 min) ; la session Hermes laisse le texte d'une séance effacée jusqu'au redémarrage, et lire le skill par outil porte le premier tour à 190 s ; décidé : repli avec Ollama direct (historique renvoyé à chaque tour, rien gardé chez l'outil), notes de séance confirmées, skill de l'équipe dans le dépôt et dans les instructions, amélioré hors de l'application sur validation de la responsable (branche `prototype/essai-outil-agent`).

- [Revue et amélioration du skill de questionnement](issues/11-revue-du-skill-de-questionnement.md) : le skill devient le « Guide de l'assistant », un pour le questionnement et un pour l'avis d'orientation, en français, avec une partie commune et une partie par thème, et une version notée sur tours, conclusions, avis et propositions ; revue préparée par Claude et validée par la responsable, à la demande et à chaque rétro, d'après des chiffres sans contenu pour l'administrateur et le rejeu de deux initiatives fictives ; première version rédigée dans un ticket de réalisation.

- [Charge du serveur : mesure sur des avis et des tours réels](issues/06-charge-du-serveur.md) : en Approfondie, un avis prend de 11 à 42 min selon l'initiative, sans être meilleur ; en Rapide, 2 min 45 s ; décidé : avis d'orientation et conclusion de séance en **Rapide**, une séance n'envoie en détail que les éléments de son thème (le reste en résumé chiffré), aucun nombre maximal de propositions, un avis par nuit au plus inchangé ; la nuit tient pour 10 initiatives ; quatre points renvoyés à la spécification.

- [Rédiger la spécification et les ADR](issues/08-rediger-la-specification.md) : spécification AO1-AO59 validée le 18.12.2026, avec ADR-0034 (avis d'orientation partagé, produit la nuit) et ADR-0035 (Ollama direct pour l'avis et la séance, mémoire tenue par ACTA) ; dix questions tranchées (avis aussi en appel direct, action suggérée reprise retirée par ACTA, limites des demandes, langue du premier propriétaire…). **Destination atteinte : carte terminée.**

## Zones floues

Aucune.

## Hors périmètre

- **Le renforcement du serveur** : la mesure du ticket [Charge du serveur](issues/06-charge-du-serveur.md) ne le justifie pas (décision du 17.12.2026).

- **Le mobile** (décision du 13.12.2026).
