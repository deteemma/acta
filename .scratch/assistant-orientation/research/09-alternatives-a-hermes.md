# Alternatives à Hermes Agent pour le questionnement par tours

Recherche du 14.12.2026 pour le ticket [09](../issues/09-alternatives-a-hermes-agent.md). Ce sont des constats : le choix de l'outil essayé au ticket 10 appartient à la responsable fonctionnelle.

## Cadre de comparaison

- **Besoin** : décisions du ticket 05 (points 11 à 20) : une session par séance pendant la séance (A), des notes de séance gardées par ACTA entre les séances (C), une mémoire cloisonnée par BA et par initiative, l'effacement complet commandé par ACTA, des skills de l'équipe lus par l'outil et améliorables avec validation humaine hors de l'application.
- **Critères** : les sept du ticket 09 (13.12.2026).
- **Terme de comparaison** : la recherche 03 (`research/hermes-questionnement-par-tours`, Hermes Agent v1.0.0), complétée ici par la documentation de la v1.0.3.
- **Cadre d'ACTA** : ADR-0022 (ACTA assemble le contexte, file dans ACTA, réseau interne, Ollama hors d'ACTA), ADR-0023 (données de Hermes en mémoire vive), ADR-0002 (TypeScript de bout en bout), `hermes/config.yaml`, `compose.yaml` (modèle `batiai/gemma4-26b:iq4`, parallélisme 1).

## Sources et versions étudiées

Sources de première main seulement : dépôts officiels clonés le 14.12.2026 (code et documentation du dépôt), API GitHub (versions, licences), registre npm. Rien n'a été exécuté, ni sur le serveur de production ni en local : aucun constat ne repose sur un essai.

| Outil | Version la plus récente (date) | Source lue |
|---|---|---|
| Hermes Agent | **v1.0.3** (12.12.2026) ; v1.0.0 installée | `NousResearch/hermes-agent`, étiquette `v1.0.3` (commit `0d11464`), `apps/docs/` |
| Letta | serveur `letta-ai/letta` **archivé** (dernière version 0.16.8, 14.05.2026) ; successeur **Letta Code v0.34.98** (08.12.2026) | `letta-ai/letta` (README, commits), `letta-ai/letta-code` (`main`, commit `eb61bfb`, 14.12.2026) |
| Mem0 | Python **v2.2.1**, TypeScript **3.3.1** (25.09.2026) | `mem0ai/mem0` (`main`, commit `50d6f44`, 08.12.2026) |
| Zep / Graphiti | Graphiti **v0.32.1** (24.11.2026), **v1.0.0rc1** (09.12.2026) ; Zep : service en nuage | `getzep/graphiti` (`main`, commit `d34b01a`, 11.12.2026), `getzep/zep` (README) |
| LangGraph.js | `@langchain/langgraph` **1.8.0** (12.12.2026), `@langchain/langgraph-checkpoint-postgres` 1.2.0, `@langchain/ollama` 1.3.2 | `langchain-ai/langgraphjs` (`main`, commit `bd066e2`, 13.12.2026), npm |
| Deep Agents (JS) | `deepagents` **1.17.3** (10.12.2026) | `langchain-ai/deepagentsjs` (`main`, commit `4d1f66e`, 10.12.2026) |
| Mastra | `@mastra/core` **1.89.0** (10.12.2026) | `mastra-ai/mastra` (`main`, commit `d165a46`, 14.12.2026), `docs/` |
| Ollama (appel direct) | **v0.40.22** (05.12.2026) | `ollama/ollama`, étiquette `v0.40.22`, `docs/api.md`, `docs/faq.mdx` |

Deep Agents et Mastra ne figuraient pas dans les pistes du ticket : ce sont les deux candidats sérieux trouvés en cours de recherche, écrits en TypeScript et dotés de skills et de mémoire.

## Constats communs à tous les outils

1. **Le coût en temps vient du modèle, pas de l'outil.** Tous envoient leurs requêtes au même Ollama, qui traite une requête à la fois par modèle par défaut (`OLLAMA_NUM_PARALLEL` : « other backends default to 1 », `docs/faq.mdx`, v0.40.22). Ce qui distingue les outils, c'est le **nombre d'appels au modèle par tour** et la **longueur du prompt** qu'ils ajoutent. **Certitude : élevée.**
2. **Aucun outil ne connaît les utilisateurs d'ACTA.** Le cloisonnement par BA et par initiative repose partout sur un identifiant choisi par ACTA (session, thread, `user_id`, `resourceId`, agent). Mastra le dit expressément : « The memory system doesn't enforce access control » (`docs/memory/message-history.mdx`, ligne 302) ; Graphiti aussi pour ses serveurs de référence (« Any caller can read, change, or delete data in any `group_id` », README, ligne 330). **Certitude : élevée.**
3. **La validation humaine d'une amélioration de skill** (ticket 05, point 15) se fait hors de l'application, par un changement relu dans le dépôt. Seul Hermes offre une mise en attente native des écritures de skills ; ailleurs, il faut qu'ACTA demande une proposition au modèle et la range pour relecture, ce qui revient au même travail que sans outil. **Certitude : moyenne** (déduit des fonctions décrites, non essayé).
4. **Une suppression dans une base n'efface pas physiquement le texte tout de suite.** L'ADR-0023 l'a constaté pour SQLite ; PostgreSQL garde de même les lignes supprimées jusqu'au `VACUUM` (comportement documenté de PostgreSQL, non vérifié ici sur la base d'ACTA). Cela vaut pour tout outil qui stocke sur disque, y compris la base d'ACTA qui garde déjà les demandes. **Certitude : moyenne.**

## Hermes Agent (terme de comparaison)

Constats de la recherche 03 (v1.0.0), complétés par la documentation v1.0.3.

| Critère | Constat | Certitude |
|---|---|---|
| 1. Tout sur le serveur | Oui, déjà en place (service `assistant`, réseaux internes, Ollama). | Élevée |
| 2. Continuité, cloisonnement | Session par `session_id` sur `/v1/runs` (recherche 03, § 1). Mémoire **commune à l'instance** (`MEMORY.md`, `USER.md`) ; seule séparation forte : une instance ou un « agent » (profil) par utilisateur, avec sa propre clé (`api-server.md`, « Multi-User Setup with Agents »). En-tête `X-Hermes-Session-Key` (présent dans la documentation v1.0.0 et v1.0.3) : clé stable transmise au **fournisseur de mémoire externe** (Honcho) pour en dériver une portée (`api-server.md`, lignes 764-775). Le greffon Mem0 de Hermes garde un `user_id` fixé par configuration (`integrations/hermes-plugin-mem0/tests/smoke_hermes.py`, lignes 112-157). Un cloisonnement par BA et par initiative à l'intérieur d'une instance n'existe donc qu'à travers un fournisseur externe (Honcho, service à part). | Élevée (documentation) ; moyenne pour Mem0 (lecture des tests) |
| 3. Survie au redémarrage | Non dans ACTA : `/opt/data` en mémoire vive (ADR-0023). Reprise par l'historique renvoyé par ACTA (`conversation_history`, recherche 03, § 2). | Élevée |
| 4. Skills améliorables avec validation | Oui : `skill_manage` + `skills.write_approval: true` met chaque écriture en attente (`~/.hermes/pending/skills/`), avec approbation ou refus (`skills.md`, lignes 669-702, v1.0.3). Lecture par `skills_list`/`skill_view` : un appel d'outil en plus par tour (recherche 03, § 3.5). Les écritures en attente sont dans `/opt/data`, donc perdues au redémarrage chez ACTA. | Élevée (documentation) ; non essayé |
| 5. Effacement complet | `DELETE /api/sessions/{id}` ; résidus SQLite neutralisés par la mémoire vive (ADR-0023) ; clé d'idempotence gardée 24 h (recherche 03, § 1.5). Mémoire commune : impossible d'effacer « la part » d'un BA. | Élevée |
| 6. Coût en temps | Prompt Hermes ~600 tokens sans outil (ticket 10 du premier lot) ; un tour court estimé de 1 min 30 à 3 min avec `qwen3.5:9b` ; 41 s mesurées pour une réponse courte avec `batiai/gemma4-26b:iq4` (recherche 03, § 4). Lecture d'un skill : un appel au modèle de plus. | Moyenne |
| 7. Maturité, licence, intégration | MIT ; v1.0.3 (12.12.2026), versions très fréquentes (quatre étiquettes entre le 12 et le 13.12.2026). Python, hors du monorepo ; déjà intégré à ACTA (client HTTP de `/v1/runs`, `hermes/config.yaml`, ADR-0022/0023). Configuration à revérifier à chaque mise à jour (ADR-0023, « À surveiller »). | Élevée |

## Letta (ex-MemGPT) et Letta Code

**Changement majeur** : le serveur Letta « V1 » est retiré. Le dépôt `letta-ai/letta` a été archivé (« chore: archive the legacy server repository », 16.08.2026) ; son README renvoie à `letta-ai/letta-code` : « The archive branch contains the retired Letta V1 API server ». Le serveur auto-hébergeable avec API REST, que visait la piste du ticket, n'est donc plus maintenu. **Certitude : élevée.**

Le successeur, Letta Code, est un « stateful agent harness » orienté programmation (CLI, `letta server`, canaux Slack/Telegram), en TypeScript.

| Critère | Constat | Certitude |
|---|---|---|
| 1. Tout sur le serveur | Letta Cloud est le choix par défaut (« Letta Cloud is the default », README) ; un mode local existe et accepte Ollama (`src/backend/local/local-provider-auth-store.ts`, `LOCAL_OLLAMA_PROVIDER_NAME`), mais il est activé par la variable `LETTA_LOCAL_BACKEND_EXPERIMENTAL` (`src/backend/local/paths.ts`) : il est **expérimental**. Plusieurs fonctions exigent une connexion à Letta (ordinateurs distants, secrets). | Élevée |
| 2. Continuité, cloisonnement | Mémoire par **agent** (blocs de mémoire, MemFS suivi par git, `getLocalBackendMemoryFilesystemRoot(agentId)`) ; un agent par couple BA × initiative est concevable. Mais l'agent peut chercher dans « all messages and agents » et appeler d'autres agents (README, « Message search », « Subagents ») : à couper. | Moyenne |
| 3. Survie au redémarrage | Oui, stockage local sur disque (MemFS, `local-store.ts`). Contraire à l'ADR-0023 tel quel. | Moyenne |
| 4. Skills améliorables | Oui, c'est le cœur du produit (« rewriting their own memory, skills, prompts, and even the harness itself »). L'agent réécrit lui-même ; la trace passe par git (MemFS), pas par une mise en attente avant application. | Moyenne |
| 5. Effacement complet | `letta skills delete`, suppression d'agents ; historique git de MemFS qui garde les versions précédentes : effacer vraiment demande de supprimer le dépôt de l'agent. | Faible |
| 6. Coût en temps | Le modèle MemGPT gère sa mémoire **par appels d'outils** ; Letta Code ajoute un prompt système d'agent de programmation, des outils (terminal, fichiers) à restreindre par `--allowedTools`/`--disallowedTools` (`src/headless.ts`, lignes 613-621). Appels d'outils nombreux : défavorable avec un petit modèle sans carte graphique (ADR-0022, option a). | Moyenne |
| 7. Maturité, licence, intégration | Apache-2.0 ; versions quasi quotidiennes (v0.34.96 à v0.34.98 entre le 07 et le 08.12.2026) ; protocole de l'App Server propre (WebSocket, `src/app-server-client.ts`). Image Docker fournie avec terminal, git, cron (`docker/Dockerfile`). Changement d'architecture complet en 2026. | Élevée |

## Mem0

Une **couche de mémoire**, pas un agent : elle ne tient ni la séance ni les skills. Elle extrait des « souvenirs » des messages et les retrouve par recherche sémantique.

| Critère | Constat | Certitude |
|---|---|---|
| 1. Tout sur le serveur | Mode OSS en processus, avec Ollama pour le modèle et les plongements (`mem0-ts/src/oss/src/llms/ollama.ts`, `embeddings/ollama.ts`). Demande un **modèle de plongements** en plus dans Ollama et un **magasin de vecteurs** (`pgvector`, Qdrant…, `vector_stores/`) ; la base d'ACTA n'a pas `pgvector` aujourd'hui (aucune mention dans le dépôt). **Télémétrie active par défaut** vers PostHog (`MEM0_TELEMETRY` vaut `true` sauf `"false"`, `utils/telemetry.ts`, lignes 14-20) et lecture d'un fichier de notices sur `raw.githubusercontent.com` (`utils/notices.ts`, ligne 23) : à couper, et inopérant de toute façon sur un réseau interne. | Élevée |
| 2. Continuité, cloisonnement | Pas de session : la continuité reste à tenir par ACTA ou par un autre outil. Cloisonnement par `userId`, `agentId`, `runId` obligatoire à l'ajout (« One of the filters: userId, agentId or runId is required! », `memory/index.ts`, ligne 796) : `userId` = BA, `runId` = initiative, par exemple. | Élevée |
| 3. Survie au redémarrage | Oui, si le magasin de vecteurs et l'historique (SQLite par défaut) sont sur disque. | Élevée |
| 4. Skills | Aucun. | Élevée |
| 5. Effacement complet | `deleteAll({ userId, runId })` supprime les souvenirs du magasin de vecteurs, mais **chaque suppression écrit l'ancien texte dans l'historique** (`addHistory(memoryId, prevValue, null, "DELETE")`, `memory/index.ts`, `deleteMemory` ; idem Python, `mem0/memory/main.py`, `_delete_memory`). Seul `reset()` vide l'historique, pour toute l'instance. | Élevée (code) |
| 6. Coût en temps | Un appel au modèle à chaque ajout (« LLM extraction (single call) », sortie JSON, `main.py`, lignes 942-963), plus un calcul de plongements à chaque ajout et chaque recherche. Pas d'appel d'outil. | Élevée |
| 7. Maturité, licence, intégration | Apache-2.0 ; très utilisé (≈ 70 000 étoiles) ; SDK TypeScript officiel ; dernière version publiée le 25.09.2026, dépôt actif (commit du 08.12.2026). Ne remplace pas Hermes : au mieux un complément pour la mémoire entre séances, que le ticket 05 confie déjà aux notes de séance gardées par ACTA (C). | Élevée |

## Zep et Graphiti

- **Zep** n'est plus un logiciel auto-hébergeable : `getzep/zep` « is **not** Zep's product or service » et contient des exemples pour **Zep Cloud** (README). Éliminé par le critère 1. **Certitude : élevée.**
- **Graphiti** est le moteur libre de graphe de connaissances temporel derrière Zep.

| Critère | Constat | Certitude |
|---|---|---|
| 1. Tout sur le serveur | Possible avec Ollama par son point compatible OpenAI (README, lignes 563-618), mais il faut une **base de graphe** (Neo4j, FalkorDB, Neptune, ou Relate embarqué) et un modèle de plongements. Télémétrie anonyme active par défaut (README, « Telemetry », lignes 936-981). | Élevée |
| 2. Continuité, cloisonnement | Pas de session ni d'agent : une mémoire en graphe, cloisonnée par `group_id` (un graphe par BA × initiative). | Élevée |
| 3. Survie au redémarrage | Oui (base de graphe sur disque). | Élevée |
| 4. Skills | Aucun. | Élevée |
| 5. Effacement complet | `remove_episode(uuid, group_id)` et suppressions par `group_id` dans les pilotes (`driver/falkordb/operations/*_ops.py`, `delete_by_group_id`). | Moyenne |
| 6. Coût en temps | Plusieurs appels au modèle par épisode (extraction d'entités et de faits, déduplication) avec sortie structurée. Le README prévient : « particularly problematic when using smaller models » (ligne 170) et « Very small models frequently emit JSON that doesn't match the requested schema » (ligne 634). Le plus coûteux des candidats. | Élevée (avertissement officiel) ; durée non mesurée |
| 7. Maturité, licence, intégration | Apache-2.0 ; Python ≥ 3.11 ; v1.0 en version candidate (09.12.2026) ; serveurs REST et MCP de référence « not production deployments », sans authentification (README, lignes 320-335). Nouveau service et nouvelle base dans Compose. | Élevée |

## LangGraph.js

Bibliothèque TypeScript pour écrire soi-même un agent sous forme de graphe d'étapes, avec un état persistant par fil (`thread_id`).

| Critère | Constat | Certitude |
|---|---|---|
| 1. Tout sur le serveur | Oui : bibliothèque dans le conteneur `api` d'ACTA, aucun service de plus ; modèle par `@langchain/ollama` (1.3.2). La plateforme LangGraph (serveur, LangSmith) n'est pas nécessaire. | Élevée |
| 2. Continuité, cloisonnement | Session = `thread_id` (un fil par séance) ; mémoire durable dans un « store » à espaces de noms (`namespace: string[]`, `checkpoint-postgres/src/store/index.ts`, ligne 91), par exemple `["ba", id, "initiative", id]`. Cloisonnement tenu par le code d'ACTA. | Élevée |
| 3. Survie au redémarrage | Oui : `PostgresSaver` (`@langchain/langgraph-checkpoint-postgres` 1.2.0) crée ses tables dans un schéma choisi (`migrations.ts`) ; la base PostgreSQL d'ACTA peut les porter. | Élevée |
| 4. Skills | Aucun concept de skill dans LangGraph : le texte du skill se met dans les instructions, comme aujourd'hui (AS26). L'amélioration validée est à écrire par ACTA. | Élevée |
| 5. Effacement complet | `deleteThread(threadId)` supprime en une transaction les points de reprise et écritures du fil (`checkpoint-postgres/src/index.ts`, lignes 882-900) ; suppression d'éléments du store par clé. Mêmes résidus physiques que toute la base d'ACTA (constat commun 4). | Élevée |
| 6. Coût en temps | Ce que le graphe appelle, rien de plus : un appel au modèle par tour possible, sans appel d'outil. | Élevée |
| 7. Maturité, licence, intégration | MIT ; versions fréquentes (1.8.0 le 12.12.2026) ; en TypeScript, dans le monorepo (ADR-0002) ; dépend de l'écosystème LangChain (`@langchain/core`). La file, le délai maximal et l'annulation restent dans ACTA comme aujourd'hui (ADR-0022, point 3). | Élevée |

## Deep Agents (JS), au-dessus de LangGraph

« The batteries-included agent harness » de LangChain : un agent prêt à l'emploi sur LangGraph.js, avec skills au format agentskills.io et mémoire de type `AGENTS.md`.

| Critère | Constat | Certitude |
|---|---|---|
| 1. Tout sur le serveur | Oui, bibliothèque dans `api`, Ollama par LangChain. | Élevée |
| 2. Continuité, cloisonnement | Celle de LangGraph (fil, store) ; fichiers de mémoire et de skills lus par un « backend » (état, store, système de fichiers, `src/backends/`), donc rangeables par BA et initiative. | Moyenne |
| 3. Survie au redémarrage | Oui, par le checkpointer et le store de LangGraph. | Moyenne |
| 4. Skills améliorables | Skills lus par divulgation progressive : liste dans le prompt, puis lecture par l'outil `read_file` (`src/middleware/skills.ts`, lignes 401-438). Écriture par `write_file`/`edit_file`, qu'on peut soumettre à une **approbation humaine** (`interruptOn`, `humanInTheLoopMiddleware`, `src/agent.ts`, lignes 189 et 545). | Moyenne (code lu, non essayé) |
| 5. Effacement complet | Celui de LangGraph (`deleteThread`, store). | Moyenne |
| 6. Coût en temps | Outils de planification, fichiers et sous-agents présents par défaut ; lecture d'un skill = un appel d'outil, comme Hermes. Plus lourd que LangGraph seul pour un petit modèle. | Moyenne |
| 7. Maturité, licence, intégration | MIT ; 1.17.3 (10.12.2026) ; ≈ 1 700 étoiles pour la version JS, plus jeune que la version Python. | Élevée |

## Mastra

Cadre TypeScript complet d'agents : mémoire par fils et ressources, stockage PostgreSQL, skills au format agentskills.io.

| Critère | Constat | Certitude |
|---|---|---|
| 1. Tout sur le serveur | Oui, bibliothèque dans `api`. Modèles locaux par un point compatible OpenAI (`docs/models/index.mdx`, « Use local models with Mastra », lignes 344-398 ; LM Studio recommandé, Ollama non cité nommément pour la conversation). Télémétrie de l'outil de création désactivable (`MASTRA_TELEMETRY_DISABLED`). | Moyenne |
| 2. Continuité, cloisonnement | Fil (`threadId`) + propriétaire (`resourceId`) immuable (`docs/memory/overview.mdx`, ligne 142). La mémoire de travail est **par ressource par défaut** (« Memory persists across all conversation threads for the same user », `working-memory.mdx`, lignes 27 et 76) : il faudrait prendre `resourceId` = BA × initiative, ou `scope: 'thread'`. | Élevée |
| 3. Survie au redémarrage | Oui : `@mastra/pg` (PostgreSQL). | Élevée |
| 4. Skills améliorables | Lecture par les outils `skill`, `skill_read`, `skill_search` ajoutés d'office (`docs/skills.mdx`) ; pas de mécanisme documenté d'amélioration avec validation. | Moyenne |
| 5. Effacement complet | `deleteThread()`, `deleteMessages()` avec nettoyage des vecteurs (`reference/memory/settled.mdx`). | Moyenne |
| 6. Coût en temps | Lecture de skill par outil ; rappel sémantique optionnel (plongements). | Moyenne |
| 7. Maturité, licence, intégration | Apache-2.0 sauf les dossiers `ee/` (licence entreprise, `LICENSE.md`) ; versions hebdomadaires (1.89.0 le 10.12.2026) ; ≈ 30 000 étoiles. Cadre large (serveur, Studio, déploiement) dont ACTA n'utiliserait qu'une petite partie. | Élevée |

## Appel direct d'Ollama par ACTA, sans agent

ACTA envoie elle-même à `POST /api/chat` les instructions (dont le texte du skill), les données de l'initiative, les notes de séance et les tours de la séance.

| Critère | Constat | Certitude |
|---|---|---|
| 1. Tout sur le serveur | Oui ; le service `assistant` disparaîtrait, l'API rejoindrait le réseau interne d'Ollama (à reprendre dans un nouvel ADR, ADR-0022 point 9). | Élevée |
| 2. Continuité, cloisonnement | Ollama est sans état : « `messages`: the messages of the chat, this can be used to keep a chat memory » (`docs/api.md`, v0.40.22). La séance et les notes sont dans la base d'ACTA, sous ses droits (ADR-0006) : le cloisonnement est celui d'ACTA, sans tiers. C'est l'architecture « repli » du ticket 05 (point 20), appliquée aussi à la cible. | Élevée |
| 3. Survie au redémarrage | Oui par construction (tout est dans ACTA). | Élevée |
| 4. Skills améliorables | Skills = fichiers du dépôt envoyés en instructions (sans appel d'outil). Amélioration : une demande dédiée au modèle qui produit une proposition de texte, relue hors de l'application ; tout est à écrire par ACTA. | Élevée |
| 5. Effacement complet | Rien n'est gardé hors d'ACTA ; Ollama ne garde que le modèle chargé (`keep_alive`, 5 min par défaut). | Élevée |
| 6. Coût en temps | Le plus faible : pas de prompt d'agent (~600 tokens de moins que Hermes), pas d'appel d'outil ; sortie structurée par schéma JSON (`format`) si besoin. Même relecture du contexte à chaque tour qu'avec une session (recherche 03, § 4). | Élevée (mécanisme) ; durée non mesurée |
| 7. Maturité, licence, intégration | MIT ; Ollama déjà en place. À écrire dans ACTA : appel HTTP long (plusieurs minutes, en flux ou non), délai maximal, annulation, idempotence, que Hermes fournit aujourd'hui par `/v1/runs` (ADR-0022, point 3). L'ADR-0022 avait écarté cette option « pour l'instant », à rouvrir « si Hermes coûte trop cher à maintenir ». | Élevée |

## Synthèse comparée

| Critère | Hermes | Letta Code | Mem0 | Graphiti | LangGraph.js | Deep Agents | Mastra | Ollama direct |
|---|---|---|---|---|---|---|---|---|
| 1. Local, Ollama | oui | expérimental | oui (+ plongements, vecteurs) | oui (+ base de graphe) | oui | oui | oui | oui |
| 2. Session + cloisonnement BA × initiative | session oui ; mémoire commune | par agent | mémoire seule, par filtres | mémoire seule, par `group_id` | par ACTA (fil, espace de noms) | par ACTA | par `resourceId` | par ACTA |
| 3. Survie au redémarrage | non (ADR-0023) | oui (disque) | oui | oui | oui (PostgreSQL) | oui | oui (PostgreSQL) | oui |
| 4. Skills améliorés avec validation | **natif** (`write_approval`) | réécriture libre, trace git | aucun | aucun | à écrire | approbation d'outil | lecture seule | à écrire |
| 5. Effacement complet | session oui ; mémoire commune non | faible | historique gardé | par groupe | oui | oui | oui | oui |
| 6. Appels au modèle par tour | 1 (+1 par skill lu) | plusieurs (outils) | +1 à l'ajout | plusieurs | 1 | 1 (+1 par skill) | 1 (+1 par skill) | 1 |
| 7. Intégration | en place, Python | TS, protocole propre | TS, service vecteurs | Python, nouveau service | TS dans `api` | TS dans `api` | TS dans `api` | TS dans `api` |

**Ce que les constats montrent (sans trancher)** :

- **Écartés par les critères** : Zep (en nuage seulement), Letta (serveur archivé ; successeur centré sur le nuage et la programmation, mode local expérimental). Mem0 et Graphiti sont des **couches de mémoire**, sans session ni skill : ils ne remplacent pas Hermes et couvrent une mémoire entre séances que le ticket 05 confie déjà aux notes de séance gardées par ACTA (C) ; Graphiti est en outre averti comme fragile avec les petits modèles.
- **Ce que Hermes est seul à offrir** : la mise en attente native des améliorations de skills (`skills.write_approval`), déjà dans l'outil installé. Ses limites face aux critères 2, 3 et 5 : mémoire propre commune à l'instance, rien qui survive au redémarrage chez ACTA, et un cloisonnement par BA et initiative qui reposerait entièrement sur les identifiants de session d'ACTA. Autrement dit, pour la cible du ticket 05 (A + C), Hermes n'apporte que la session et la mise en attente des skills ; tout le reste est déjà tenu par ACTA.
- **LangGraph.js** (éventuellement avec Deep Agents) déplace la session dans la base d'ACTA, en TypeScript, et satisfait les critères 2, 3 et 5 par construction ; il ne fournit ni file ni validation des skills.
- **L'appel direct d'Ollama** satisfait tous les critères sauf l'effort d'intégration (file d'attente et appels longs à reprendre dans ACTA) et donne le tour le plus court ; c'est déjà le repli du ticket 05.

**Pour l'essai du ticket 10** : Hermes reste le candidat qui demande le moins de travail pour un essai, puisqu'il est installé et que seule sa configuration change (session gardée, `skills_list`/`skill_view`, `skill_manage` avec `write_approval`). Si un second candidat devait être essayé en parallèle, les constats désignent **l'appel direct d'Ollama** (ou LangGraph.js, s'il faut un cadre pour la session) : il sert de témoin pour mesurer ce que Hermes ajoute réellement en qualité et en durée, et c'est le repli déjà décidé.

## Ce que cette recherche ne tranche pas

- Le choix de l'outil essayé, et des critères de réussite de l'essai : ticket 10, avec la responsable.
- La durée réelle d'un tour avec `batiai/gemma4-26b:iq4` selon l'outil : aucune mesure ici (ticket 06).
- La fiabilité réelle des appels d'outils de `batiai/gemma4-26b:iq4` (lecture de skills, écriture de skills) : à observer à l'essai.
- Tout nouvel ADR (sortie de Hermes, données hors mémoire vive) : ticket 08, sur décision de la responsable.
