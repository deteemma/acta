# 12: Vérifications sur Ollama

**What to build:** Avant toute construction, vérifier sur le PC et en production les trois points dont dépend l'appel direct d'Ollama par l'API (ADR-0035), et rapporter le résultat à la responsable fonctionnelle. Un résultat contraire est rapporté sans contournement inventé.

**Blocked by:** —

**Status:** done

Règles : [spécification](../spec.md), « Points de vigilance » 1 à 3 ; ADR-0035, points 1, 6 et 7. Données d'essai : initiatives fictives de [`mesures-06/`](../mesures-06/) seulement, jamais une initiative réelle.

- [x] **Réponse structurée** : avec `batiai/gemma4-26b:iq4`, sans réflexion, Ollama rend une réponse conforme à un schéma JSON (format structuré d'Ollama) pour un avis d'orientation (trois parties, propositions avec sorte et champs du ticket 01, point 4) et pour une conclusion de séance ; au moins cinq essais par cas, sur l'initiative jeune et l'avancée ; noter le taux de réponses conformes.
- [x] **Durée** : comparer avec les 2 min 45 s d'un avis Rapide et la minute d'une conclusion du ticket 06.
- [x] **Réseau** : un conteneur branché au réseau `assistant-modele` (comme le sera l'API) joint Ollama et n'atteint pas Internet ; sur le PC et en production.
- [x] **Contexte du modèle** : un appel direct avec 65 536 tokens, alternant avec une demande par Hermes, ne fait plus recharger le modèle (ticket 06, constat 8). **Résultat contraire** : voir le point 4 du compte rendu.
- [x] Fichiers d'essai effacés du serveur ; scripts et résultats bruts versés dans `.scratch/assistant-orientation/verifications-12/`.
- [x] Compte rendu dans ce ticket, avec une recommandation sur le schéma à retenir pour les tickets 14 et 19.

## Compte rendu

Essai du 18.12.2026 sur le serveur de production, de 16 h 45 à 19 h 40 (heure du PC) : Ollama 0.40.21, `batiai/gemma4-26b:iq4`, sans réflexion (`think: false`), contexte de 65 536 tokens, une requête à la fois. Initiatives **fictives** seulement : la jeune et l'avancée du ticket 06 ; pour la conclusion, la séance témoin T1 (jeune) et une courte séance rédigée pour l'essai sur l'avancée (`verifications-12/donnees/seance-avancee.json`). Les requêtes partent d'un conteneur de l'image d'ACTA 1.8.0 branché sur le seul réseau `acta-assistant-modele`, comme le sera l'API. Fichiers d'essai effacés du serveur. Scripts, réponses brutes et lisibles, journaux et tableau détaillé : [`verifications-12/`](../verifications-12/) ([`resultats.md`](../verifications-12/resultats.md)).

**Schémas essayés** (paramètre `format` d'Ollama ; listes de valeurs d'ACTA : sortes, rôles, niveaux, natures, types d'exigence, tâches et techniques BABOK) :
- **plat** : une seule forme de proposition, avec tous les champs de sorte facultatifs ;
- **par sorte** : une forme par sorte, avec ses champs obligatoires (ticket 01, point 4) ;
- **par thème** (essai complémentaire, avis seulement) : la variante « par sorte », plus les tâches de « Ce qui est à faire » limitées à celles du thème désigné.

Le schéma n'est pas recopié dans le message : Ollama l'impose, et le recopier ajouterait environ 2 500 tokens à lire, soit environ 80 s par appel. La consigne décrit seulement les champs en français.

### 1. Réponse structurée : conforme

| Cas | Essais | JSON lisible | Sans écart | Propositions (moyenne) | Sans les champs de leur sorte |
|---|---|---|---|---|---|
| Avis, jeune, plat | 5 | 5 | 5 | 3,4 | 15 sur 17 |
| Avis, jeune, par sorte | 5 | 5 | 5 | 3,2 | 0 sur 16 |
| Avis, avancée, plat | 5 | 5 | 2 | 3,0 | 12 sur 15 |
| Avis, avancée, par sorte | 5 | 5 | 2 | 3,2 | 1 sur 16 |
| Avis, avancée, par thème | 5 | 5 | **5** | 3,0 | 0 sur 15 |
| Conclusion, jeune, plat | 5 | 5 | 5 | 3,8 | 19 sur 19 |
| Conclusion, jeune, par sorte | 5 | 5 | 5 | 4,0 | 0 sur 20 |
| Conclusion, avancée, plat | 5 | 5 | 5 | 3,8 | 19 sur 19 |
| Conclusion, avancée, par sorte | 5 | 5 | 5 | 4,0 | 0 sur 20 |

1. **45 réponses sur 45 sont du JSON lisible et conforme au schéma.** Toutes sont complètes (fin « stop »). Le thème est toujours entre 1 et 8 : le schéma le garantit, et le contrôle d'AO17 ne s'est jamais déclenché.
2. **Le schéma plat est inutilisable pour préremplir les formulaires.** 65 propositions sur 70 n'y portent aucun champ de leur sorte : ni rôles, ni probabilité, ni tâche BABOK. Le schéma par sorte les remplit tous, sauf une liste de besoins laissée vide.
3. **Tâches de « Ce qui est à faire » hors du thème.** Dans 7 avis sur 10 de l'initiative avancée, avec les schémas plat et par sorte, le modèle range les tâches 6.1 à 6.4 sous le thème 6 « Faire accepter les exigences ». Il confond le numéro du thème avec le chapitre 6 du BABOK. Avec le schéma par thème : 0 sur 5 (seulement 7.2 et 7.3).
4. **Reprise de l'action suggérée R12** (revue des exigences, technique 10.37) : 4 propositions en 15 avis de l'initiative avancée. Le constat 6 du ticket 06 se confirme. Le schéma n'y peut rien ; AO23 les retire à l'affichage.
5. **Références mal écrites** : 3 en tout (« PP-001 Assurés particuliers », « BA »). AO24 les laisse vides.
6. **Aucun tutoiement** relevé. La qualité du contenu n'est pas jugée ici : c'est la revue des guides (ticket 13). Exemple vu en passant : une Question proposée reprend DNF-QU-001, qui existe déjà.

### 2. Durée

Une lecture « à froid » est sans cache ; c'est le cas, la nuit, de chaque initiative. Une lecture « avec cache » reprend le même début de message que la requête précédente ; c'est le cas, dans une séance, des tours suivants et de la conclusion.

| Cas | Tokens lus | Tokens écrits | À froid | Avec cache | Ticket 06 |
|---|---|---|---|---|---|
| Avis, jeune | 1 831 | 600 à 710 | 2 min 39 s | 1 min 18 s à 1 min 54 s | — (Rapide non mesuré) |
| Avis, avancée | 2 981 | 580 à 750 | **3 min 12 s** (3 min 19 s par thème, sans le rechargement) | 1 min 25 s à 1 min 51 s | 2 min 45 s (510 tokens écrits) |
| Conclusion, jeune | 2 050 | 490 à 650 | 2 min 15 s | 1 min 05 s à 1 min 35 s | 1 min 01 s (354 tokens écrits, avec cache) |
| Conclusion, avancée | 2 827 | 490 à 625 | 2 min 45 s | 1 min 20 s à 1 min 37 s | — |

- **Avis : environ 30 s de plus** qu'au ticket 06, car le JSON fait écrire de 20 à 40 % de tokens en plus (de 6 à 7 tokens écrits par seconde, inchangé). Le passage de nuit reste court : pour 10 initiatives avancées, environ 32 min au lieu de 28.
- **Conclusion : environ 1 min 30 s** dans une séance réelle, où le cache est chaud après les tours, au lieu d'1 min. Ce n'est pas un obstacle.

### 3. Réseau : conforme, sur le PC et en production

- **Production** : le conteneur branché sur le seul réseau `acta-assistant-modele` joint Ollama (`/api/tags` lu). Il n'atteint pas Internet : `example.com` ne se résout pas et `1.1.1.1` est injoignable. Il ne joint pas non plus la base du socle.
- **PC** : Ollama n'est pas installé sur le PC, un remplaçant tenait sa place sous le nom `ollama`. L'API branchée en plus sur le réseau (fichier `reseau-pc.override.yaml`) joint le remplaçant, reste en bonne santé et garde Internet par le réseau `socle`, comme aujourd'hui. Un conteneur branché sur ce seul réseau n'a pas Internet. Montage retiré après l'essai ([`journal-pc.txt`](../verifications-12/journal-pc.txt)).
- **Remarque** : sur ce réseau, Ollama peut joindre l'API sur son port, comme Hermes le peut déjà par le réseau `assistant`. Ce n'est pas vérifié plus loin dans cet essai.

### 4. Contexte du modèle : résultat contraire

Alternance appel direct à 65 536 tokens, demande par Hermes, appel direct, demande par Hermes, appel direct :

- **chaque bascule recharge le modèle**, en 13,7 à 14,9 s ;
- l'appel direct le charge à 65 536 tokens ;
- **chaque demande par Hermes le recharge à 131 072 tokens**, alors que `hermes/config.yaml` règle `context_length` et `ollama_num_ctx` à 65 536.

**Cause vérifiée** : Hermes appelle Ollama par son interface compatible OpenAI (`OLLAMA_URL/v1`). Ollama 0.40.21 y ignore la taille de contexte demandée. Trois essais directs sur `/v1`, sans réglage, avec `options.num_ctx`, puis avec `num_ctx` à la racine, ont tous chargé le modèle à 131 072 tokens, au-delà même de `OLLAMA_CONTEXT_LENGTH=65536`. Le réglage de Hermes est donc sans effet. Cela explique aussi le contexte de 131 072 trouvé avant la mesure du ticket 06 (constat 8).

**Aucun contournement appliqué.** L'ADR-0035 (point 7) fixe « le même contexte que Hermes (65 536 tokens) » pour ne pas faire recharger le modèle. Or Hermes travaille en fait à 131 072. Décision à prendre par la responsable fonctionnelle :
- **(a)** les appels directs demandent 131 072 tokens, le contexte réel de Hermes : plus aucun rechargement. La mémoire passe de 14 à 15 Go, comme aujourd'hui à chaque demande par Hermes. Le chiffre du point 7 de l'ADR-0035 doit changer, par un nouvel ADR ;
- **(b)** chercher à faire passer Hermes par l'interface native d'Ollama (`/api`), où la taille de contexte est respectée. C'est une recherche à mener sur Hermes : je ne sais pas si sa configuration le permet ;
- **(c)** accepter environ 15 s de rechargement à chaque bascule entre une demande du premier lot et un appel direct.

**Décision de la responsable fonctionnelle (19.12.2026) : (a)**, inscrite dans l'[ADR-0036](../../../docs/adr/0036-contexte-des-appels-directs-celui-du-modele.md), validé le même jour. Les 131 072 tokens sont la taille inscrite dans le modèle (`num_ctx` de `/api/show`), et non son maximum (262 144) : ACTA lit cette valeur pour le modèle en service.

Recommandation de Claude : **(a)**. C'est la seule option qui tient l'intention du point 7 (ne pas faire recharger le modèle) sans rien changer à Hermes ni au premier lot.

### 5. Recommandation sur le schéma, pour les tickets 14 et 19

- **Propositions : schéma par sorte**, pour l'avis comme pour la conclusion, avec les champs de chaque sorte obligatoires et les listes de valeurs d'ACTA ([`schemas.mjs`](../verifications-12/schemas.mjs)).
- **Avis : schéma par thème**, qui lie le thème désigné aux tâches de « Ce qui est à faire ».
- Le schéma reste hors du texte du message ; la consigne décrit seulement les champs.
- ACTA garde ses contrôles : AO17 (thème), AO23 (doublon d'une action suggérée, nécessaire d'après le point 1.4) et AO24 (les références sont du texte libre que le schéma ne peut pas contrôler).

**Note technique pour le ticket 14** : avec `stream: false`, Ollama n'envoie rien avant la fin de la réponse. Or le `fetch` de Node abandonne au bout de 5 minutes sans réponse. Un avis de grande initiative (12 à 40 minutes au ticket 06) serait donc coupé. Il faudra lire la réponse au fil de l'eau, ou appeler sans ce délai : les essais ont utilisé `node:http` pour cette raison.
