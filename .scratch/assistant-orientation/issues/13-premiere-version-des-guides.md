# 13: Première version des deux guides et des deux initiatives fictives

**What to build:** Rédiger la première version du Guide de l'assistant pour le questionnement et de celui pour l'avis d'orientation, et verser au dépôt les deux initiatives fictives qui servent à leur revue. Claude rejoue l'avis sur les deux initiatives ; la responsable fonctionnelle juge les avis et joue le BA d'une séance sur un thème. Les guides validés sont mis en service au ticket 22.

**Blocked by:** 12 — Vérifications sur Ollama

**Status:** done

Règles : [spécification](../spec.md) AO49 à AO52 ; [ticket 11](11-revue-du-skill-de-questionnement.md), points 1 à 5, 8 et 11. Point de départ : le skill d'essai du ticket 10 (branche `prototype/essai-outil-agent`), le guide d'essai de [`mesures-06/donnees/guide-avis-essai.md`](../mesures-06/donnees/guide-avis-essai.md) et le BABOK.

- [x] Deux guides versés au dépôt, chacun avec une partie commune et une partie par thème (1 à 8), et un numéro de version (AO49, AO51).
- [x] Règles du texte : en français, au vouvoiement ; consigne de répondre dans la langue fixée par ACTA ; aucun contenu d'initiative ; données présentées comme des données ; faits calculés repris tels quels (AO50).
- [x] Guide de l'avis : trois parties (AO17), un seul thème désigné, jamais un thème déclaré « fait » ; ne pas reprendre une action suggérée comme proposition ; citer les retards fournis (ticket 06, constats 6 et 7).
- [x] Guide du questionnement : de 1 à 3 questions par tour, 5 tours au plus, aucune proposition dans un tour ; conclusion : synthèse, propositions, note de séance (AO36, AO44, AO46).
- [x] Deux initiatives fictives versées au dépôt : la jeune (« Déclaration de sinistre automobile en ligne », ticket 10) et une avancée, la plupart des thèmes entamés (ticket 11, point 8).
- [x] Rejeu de l'avis sur les deux initiatives, dans le format structuré retenu au ticket 12 ; avis montrés à la responsable.
- [x] Séance rejouée sur un thème, la responsable jouant le BA.
- [x] Validation de la responsable notée dans ce ticket, avec la version validée.

## Décisions de la responsable fonctionnelle (20.12.2026)

1. **Point de test** : le découpage du guide, règle commune dans `shared/` (partie commune et partie du thème pour une séance, guide entier pour l'avis, version lue, guide mal découpé refusé), plus un contrôle de structure des deux guides versés. La qualité du texte est jugée à la main, au rejeu.
2. **Initiative avancée** : DNF (« Dématérialisation des notes de frais »), reprise des tickets 06 et 12, sans y ajouter les thèmes 7 et 8.
3. **Rejeu** sur le serveur de production, comme au ticket 12 : conteneur temporaire de l'image d'ACTA sur le seul réseau de l'assistant, initiatives fictives seulement, fichiers effacés après.
4. **Séance rejouée** : initiative jeune, thème 3 « Recueillir l'information ».

## Décisions après le rejeu du guide de l'avis 1.0 (21.12.2026)

5. **Thème attendu pour l'initiative avancée : le 6** « Faire accepter les exigences » (fin dans 20 jours, 7 exigences en attente), et non le 3 désigné dans les 5 avis à cause des retards d'élicitation. Le guide 1.1 fait passer la date de fin proche avant les retards ; un retard seul ne désigne pas le thème.
6. **Version 1.1 du guide de l'avis** : doublons d'éléments existants interdits avec une relecture des données avant chaque proposition (8 avis sur 10 en avaient) ; « Ce qui est à faire » en phrases concrètes, sans recopier le nom de la tâche (7 sur 10 le recopiaient). Avis du rejeu 1.0 : [`rejeu-13/avis-guide-1.0.md`](../rejeu-13/avis-guide-1.0.md).
7. **Doublons acceptés** (rejeu 1.1 : encore 8 avis sur 10 reprennent un élément existant, malgré la consigne) : le BA écarte la proposition, qui ne revient plus (AO31). Aucun contrôle nouveau dans ACTA ; un contrôle comme AO23 reste une amélioration possible, à juger aux chiffres des propositions écartées (AO55). Avis du rejeu 1.1 : [`rejeu-13/avis-guide-1.1.md`](../rejeu-13/avis-guide-1.1.md) (thème 6 pour l'avancée dans 3 avis sur 5, « Ce qui est à faire » concret dans 10 sur 10).
8. **Guide du questionnement 1.1, puis 1.2**, après la séance rejouée (jeune, thème 3, 4 tours, conclusion décidée par l'assistant) : une demande de conseil du BA reçoit une réponse à la conclusion (Action avec sa technique) ; un doute exprimé devient une Question ; une piste sans réponse n'est reprise qu'une fois ; le BA est désigné par « vous » dans tout le texte, jamais par « il » ou « elle ». Les règles d'AO36 ne changent pas.

## Validation (21.12.2026)

**Validés par la responsable fonctionnelle** : Guide de l'assistant pour l'avis d'orientation en **version 1.1**, Guide de l'assistant pour le questionnement en **version 1.2** ([`shared/assistant-guides/`](../../../shared/assistant-guides/)). Mise en service au ticket 22.

## Compte rendu

**Versé au dépôt**
- Les deux guides (`shared/assistant-guides/avis-d-orientation.md`, `questionnement.md`) : en-tête `version:`, « Partie commune », « Thème 1 » à « Thème 8 ».
- La règle de découpage `shared/src/assistant-guide.ts` : partie commune et partie du thème pour une séance, guide entier pour l'avis, version lue, guide mal découpé refusé ; 5 tests, dont le contrôle des deux guides versés. Elle servira aux tickets 18 et 22.
- Les deux initiatives fictives et l'outil de rejeu (`scripts/rejeu-guides/`, mode d'emploi dans `README.md`) : les données sont mises en forme par les fonctions mêmes d'ACTA (faits calculés, retards, actions suggérées avec leur clé, thèmes), puis envoyées à Ollama sur le serveur comme au ticket 12. Fichiers d'essai effacés du serveur le 21.12.2026.
- Résultats des rejeux : [`rejeu-13/`](../rejeu-13/) (avis 1.0 et 1.1, séance et conclusions 1.0, 1.1 et 1.2, données lues).

**Constats**
- Avis : retards cités dans tous les avis de l'avancée ; aucune action suggérée reprise ; tâches toujours celles du thème désigné ; jamais un thème « fait ». Doublons d'éléments existants dans 8 avis sur 10, acceptés (décision 7).
- Séance : règles des tours tenues (3 questions, aucune proposition, vouvoiement même quand la BA tutoie). Conclusion 1.2 : « vous » tenu dans les deux essais ; Actions avec technique en réponse à la demande d'aide dans un essai sur deux. Technique parfois mal choisie (« Dictionnaire de données » pour une collecte de documents) ; le BA corrige dans le formulaire prérempli.
- **Durée** : avis « à froid » de 4 min 19 s (jeune) et 4 min 48 s (avancée), contre 2 min 39 s et 3 min 12 s au ticket 12 : le guide et les données lues (liste des 30 tâches, faits calculés) sont plus longs. Environ 50 min de passage de nuit pour 10 initiatives. Séance : 2 min 17 s pour le premier tour, environ 30 s pour les suivants, 1 à 4 min pour la conclusion selon le cache.

**Pour les tickets suivants**
- Ticket 18 : la forme d'un tour essayée ici (`questions` de 1 à 3, `conclude`) a fonctionné ; les données de séance ont été celles de l'avis entier, et non le résumé d'AO37.
- Ticket 22 : `api/src/assistant/orientation-guide.ts` (guide provisoire `0-essai`) est à remplacer par la lecture du guide versé ; vérifier que les guides, rangés dans `shared/`, sont présents dans l'image Docker de production.
