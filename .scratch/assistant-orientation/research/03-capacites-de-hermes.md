# Capacités de Hermes pour un questionnement par tours

Recherche du 13.12.2026 pour le ticket [03](../issues/03-capacites-de-hermes-pour-un-questionnement.md). Ce sont des constats : le choix entre la continuité tenue par ACTA et celle tenue par Hermes appartient au ticket 05.

## Version étudiée et sources

- **Version installée** : Hermes Agent **v1.0.0**, épinglée dans `compose.yaml` (`nousresearch/hermes-agent@sha256:f990faa4…`), vérifiée et déployée le 08.12.2026 (`.scratch/mise-a-jour-hermes/issues/01-passage-a-hermes-v1.md`). La recherche de départ (`.scratch/assistant/issues/01-…`) portait sur la v0.23.4.
- **Code source** : dépôt `NousResearch/hermes-agent`, étiquette `v1.0.0` (commit `2e0157d`, 08.12.2026). Le lien entre cette étiquette et l'empreinte de l'image n'a pas été vérifié octet par octet, mais Docker Hub donnait les étiquettes `v1.0.0`, `latest` et `stable` à cette empreinte le 08.12.2026.
- **Documentation officielle** : `website/docs/` du même dépôt et de la même étiquette (c'est la source du site de documentation).
- **Ollama** : documentation officielle (https://docs.ollama.com/context-length) et code source (`ollama/ollama`, branche `main` du 12.12.2026, commit `0befa6e`). La version d'Ollama du serveur n'est pas connue du dépôt.
- **Modèle** : fiche Ollama (https://ollama.com/library/qwen3.5) et fiche officielle (https://huggingface.co/Qwen/Qwen3.5-9B).
- **Dépôt ACTA** : `hermes/config.yaml`, `compose.yaml`, `INSTALL.md`, `shared/src/assistant-context.ts`, tickets 02 et 10 de `.scratch/assistant/`, ADR-0022 et 0023.

Rien n'a été exécuté sur le serveur.

### Point d'attention : le modèle installé n'est plus `qwen3.5:9b`

Le ticket 03 parle de `qwen3.5:9b`, le modèle des mesures du ticket 02. Depuis les réglages d'installation (ADR-0029), le modèle par défaut d'ACTA est **`batiai/gemma4-26b:iq4`** (`compose.yaml`, `INSTALL.md` § 7.1). Le ticket 04 de `.scratch/reglages-installation/` le décrit comme « le seul modèle installé sur le serveur » au 02.12.2026. Les réponses ci-dessous traitent `qwen3.5:9b` comme demandé et signalent, quand elles existent, les données mesurées avec le modèle actuel. **Certitude : élevée** (fichiers versionnés), sauf changement sur le serveur depuis.

## 1. Sessions multi-tours par l'API de Hermes

**Constats**

1. **Les sessions existent et se poursuivent par l'API.** Sur `POST /v1/runs`, quand `session_id` désigne une session Hermes existante et qu'aucun `conversation_history` ni `previous_response_id` n'est fourni, le travail charge la transcription de cette session (documentation `user-guide/features/api-server.md`, section « POST /v1/runs » ; code `gateway/platforms/api_server_runs.py`, lignes 887-889 : `conversation_history = await self._conversation_history_for_session(...)`). La transcription est lue dans la base de Hermes (`state.db`), `gateway/platforms/api_server.py`, ligne 2499. ACTA envoie déjà un `session_id` propre à chaque demande (`acta-<id de la demande>`, `shared/src/assistant-context.ts`). **Certitude : élevée.**
2. **Autres voies de continuité** : `POST /v1/responses` avec `previous_response_id` ou `conversation` (historique gardé par Hermes, au plus 100 réponses conservées, éviction LRU), `POST /api/sessions/{id}/chat` (un tour synchrone) et l'en-tête `X-Hermes-Session-Id` sur `/v1/chat/completions`. ACTA n'utilise aujourd'hui que `/v1/runs`. **Certitude : élevée** (documentation, sections « Multi-turn with previous_response_id », « Sessions API », « Limitations »).
3. **Identifiant** : choisi par l'appelant (`session_id`), renvoyé par `GET /v1/runs/{id}`. Si l'appelant n'en donne pas, la session prend le `run_id` (`api_server_runs.py`, ligne 878 : `session_id = selected_session_id or run_id`). Une session créée par l'API ne peut pas reprendre une session d'une autre surface (CLI, TUI…) : refus 409 `permission_denied` (documentation, « API sessions are their own sessions »). **Certitude : élevée.**
4. **Tours simultanés sur une même session** : sérialisés par un verrou de tour (« Session turn leases serialize concurrent writers », documentation « POST /v1/runs »). **Certitude : élevée.**
5. **Durée de conservation.**
   - La **session** reste dans `state.db` jusqu'à sa suppression (`DELETE /api/sessions/{id}`). Le nettoyage automatique est **coupé par défaut** (`sessions.auto_prune: False`, `retention_days: 90`, `hermes_cli/config_defaults.py`, lignes 2215-2225), et `hermes/config.yaml` ne le règle pas. Chez ACTA, le dossier de données est en mémoire vive (ADR-0023) : **un redémarrage de Hermes efface toutes les sessions**, et donc toute conversation en cours. **Certitude : élevée.**
   - L'**état d'un travail** (`GET /v1/runs/{id}`) est gardé une heure après sa fin (`_RUN_STATUS_TTL = 3600`, `gateway/platforms/api_server.py`, ligne 3776). Cela concerne le résultat d'un tour, pas la conversation. **Certitude : élevée.**
   - La **clé d'idempotence** de `/v1/runs` est gardée 24 heures (`RETENTION_SECONDS = 24 * 60 * 60`, `api_server_run_idempotency.py`, ligne 62). Le texte reste aussi dans `runs_idempotency.db-wal` après suppression de la session (constat du 08.12.2026), en mémoire vive. **Certitude : élevée.**
   - L'agent mis en cache pour une session est libéré après une heure d'inactivité (`_AGENT_CACHE_IDLE_TTL_SECS = 3600.0`, `gateway/run.py`, ligne 55). C'est un cache technique : la transcription reste dans `state.db`. **Certitude : moyenne** (effet exact sur l'API non vérifié).
6. **Isolement entre utilisateurs.**
   - Hermes ne connaît pas les utilisateurs d'ACTA. Toutes les demandes arrivent avec la même clé d'API, et quiconque tient la clé peut lister et lire toutes les sessions (`GET /api/sessions`, `GET /api/sessions/{id}/messages`). L'isolement entre auteurs repose donc **entièrement sur ACTA** : un identifiant de session distinct par conversation, jamais réutilisé pour un autre auteur. Comme l'indiquait déjà la recherche de départ (ADR-0022, « Faits établis »), un identifiant de session n'est pas une barrière d'autorisation. **Certitude : élevée.**
   - Le seul isolement fort proposé par Hermes est une instance (ou un agent) séparée, avec sa propre clé (documentation, « Multi-User Setup with Agents »). **Certitude : élevée.**
   - Ce qui pourrait faire passer une information d'une session à une autre (mémoire, profil d'utilisateur, recherche dans l'historique `session_search`) est coupé dans `hermes/config.yaml` (constaté sur v1.0.0 le 08.12.2026). **Certitude : élevée.**
7. **Compatibilité avec la mémoire coupée.** La « mémoire » de Hermes désigne les notes durables `MEMORY.md` et `USER.md`, injectées au début de chaque session (documentation `user-guide/features/memory.md`). La transcription d'une session est une autre chose : elle reste disponible quand `memory_enabled` et `user_profile_enabled` sont à `false`, ce que montre le code de chargement de l'historique (point 1), qui ne dépend pas de ces réglages. Garder une session d'un tour à l'autre ne demande donc de réactiver ni la mémoire ni la recherche dans l'historique. **Certitude : élevée** pour la distinction ; **moyenne** pour l'absence de tout effet de bord, faute d'essai sur v1.0.0.
8. **Compatibilité avec ADR-0022 et ADR-0023 (faits, sans décision).**
   - ADR-0022, point 8, prévoit qu'ACTA supprime la session « dès que l'avis est récupéré ». Une conversation tenue par Hermes suppose au contraire de garder la session **entre** deux tours, donc pendant que le BA réfléchit à sa réponse.
   - ADR-0023 : la session reste en mémoire vive, rien n'est écrit sur disque. Un redémarrage (déploiement, mise à jour, arrêt du serveur) fait perdre la conversation en cours.
   - Ces deux points relèvent du ticket 05 (et d'un nouvel ADR si nécessaire).
9. **Compactage au-delà d'un seuil.** Quand la conversation dépasse un seuil, Hermes la **résume** (compactage avec perte, par un appel au modèle). Le seuil par défaut est 50 % de la fenêtre, relevé à **75 %** pour les fenêtres de moins de 512 000 tokens (`hermes_cli/config_defaults.py`, lignes 564-582 ; `agent/context_compressor.py`, lignes 1079-1080), soit environ **49 000 tokens** avec la fenêtre de 65 536 d'ACTA. **Certitude : moyenne** (lecture du code, pas d'essai).

## 2. Renvoi de tout l'historique à chaque tour (sans état chez Hermes)

**Constats**

1. **Faisable sur `/v1/runs`.** Le champ `conversation_history` (tableau de messages `{role, content}`) est accepté. Il **prime** sur l'historique de la session, même quand un `session_id` est donné (documentation : « A nonempty `/v1/runs` `conversation_history` is authoritative, even with an explicit `session_id` » ; code `api_server_runs.py`, lignes 531-568). Chaque message est réduit à un rôle et un texte. **Certitude : élevée.**
2. **Hermes crée quand même une session à chaque travail** (avec le `session_id` donné, ou le `run_id`, point 1.3). La suppression de session après chaque tour, prévue par ADR-0022 point 8, reste donc nécessaire comme aujourd'hui. **Certitude : moyenne** (déduit du code ; non vérifié avec `conversation_history`).
3. **`/v1/chat/completions`** est aussi « sans état » par construction (tout l'historique dans `messages`). Il fonctionne en synchrone, sans le suivi en différé de `/v1/runs` qu'utilise ACTA. **Certitude : élevée.**
4. **Taille de contexte utilisable.**
   - `qwen3.5:9b` : fenêtre native de **262 144 tokens** (fiche officielle Qwen3.5-9B : « 262,144 natively » ; fiche Ollama : « 256K context window »). Le modèle n'est donc pas la limite.
   - **Ollama** : la fenêtre par défaut dépend de la mémoire graphique (« < 24 GiB VRAM: 4k context ») ; elle se règle par `OLLAMA_CONTEXT_LENGTH` et une fenêtre plus grande demande plus de mémoire (docs.ollama.com/context-length).
   - **Hermes** : exige au moins **64 000 tokens** (`MINIMUM_CONTEXT_LENGTH = 64_000`, `agent/model_metadata.py`, ligne 283) et envoie à Ollama la taille réglée dans `model.ollama_num_ctx` à chaque requête (`agent/agent_init_ollama.py`). ACTA règle `context_length` et `ollama_num_ctx` à **65 536** (`hermes/config.yaml`).
   - **Plafond pratique** : environ 65 536 tokens, dont il faut retirer le prompt de Hermes (environ 600 tokens sans outil, ticket 10), les instructions d'ACTA, les données lues et la place de la réponse. Au-delà de **~49 000 tokens**, Hermes compacte (point 1.9). **Certitude : élevée** pour les valeurs réglées ; **moyenne** pour le seuil de compactage.
   - **Ordre de grandeur** : les données d'une initiative avec une page longue font au plus ~4 600 tokens (ticket 02) ; le plafond des données lues est de 16 000 tokens (AS21). Il resterait donc de la place pour plusieurs dizaines de tours courts. **Certitude : moyenne** (dépend de la longueur des tours, non mesurée).
5. **Au-delà de la fenêtre, Ollama tronque en silence.** Avec la troncature active, Ollama retire les messages **les plus anciens** jusqu'à ce que le prompt tienne, en gardant les messages système et le dernier message (`server/prompt.go`, `chatPrompt`, lignes 21-40). Aucun message d'erreur n'est rendu. **Certitude : moyenne** (code de la branche `main`, pas de la version du serveur ; chemin OpenAI-compatible utilisé par Hermes non vérifié en détail).
6. **Réflexion dans l'historique** : la fiche Qwen3.5 recommande de ne garder dans l'historique que la réponse finale, sans le contenu de réflexion (« the historical model output should only include the final output part »). Avec un historique renvoyé par ACTA, cela revient à ne renvoyer que les avis eux-mêmes. **Certitude : élevée** (fiche officielle).

## 3. Skills Hermes et questionnement par tours

**Constats**

1. **Ce qu'est un skill** : un document de connaissances en Markdown (`SKILL.md`, avec un en-tête YAML `name`, `description`…, puis des sections libres comme « When to Use », « Procedure »), au format ouvert agentskills.io. Les skills se trouvent dans `~/.hermes/skills/` ou dans des dossiers externes déclarés (documentation `user-guide/features/skills.md`, « SKILL.md Format », « External Skill Directories »). **Certitude : élevée.**
2. **Comment le modèle y accède** (« Progressive Disclosure ») :
   - par des **outils** : `skills_list` (liste) et `skill_view` (contenu) ;
   - par une **commande** `/nom-du-skill` dans les interfaces de conversation (CLI, messageries), qui charge le contenu dans le message de l'utilisateur.
   **Certitude : élevée.**
3. **Sans outil autorisé, un skill est inaccessible.**
   - L'index des skills n'entre dans le prompt système que si l'un des outils `skills_list`, `skill_view` ou `skill_manage` est autorisé (`agent/system_prompt.py`, ligne 319). Le ticket 10 l'a constaté : aucune liste de skills dans le prompt.
   - Les commandes `/nom-du-skill` ne sont pas interprétées sur `/v1/runs` : le texte `input` est transmis tel quel à `run_conversation` (`api_server_runs.py`, lignes 755-765 et 1019-1020) ; le code de l'API ne fait pas appel au module des commandes de skills (`agent/skill_commands.py`, utilisé par `gateway/run_inbound.py`, `webhook.py` et la TUI). **Certitude : moyenne** (absence constatée dans le code, pas d'essai).
   - Utiliser un skill demanderait donc d'autoriser au moins `skills_list` et `skill_view`, ce que permet l'ADR-0022 (point 7) mais pas AS26 ni AS36 (« aucun skill ni aucun outil »). **Certitude : élevée.**
4. **Sans mémoire et sans écriture de skills** : un skill écrit par l'équipe se lit sans mémoire ni `skill_manage`. L'écriture se coupe à part (`skills.creation_nudge_interval: 0`, `curator.enabled: false` dans `hermes/config.yaml`), et Hermes propose une validation des écritures (`skills.write_approval`). **Certitude : élevée** (documentation), non essayé avec la lecture activée.
5. **Un skill peut-il porter le déroulement d'un questionnement ?**
   - Un skill ne contient que du texte : des consignes (« posez une question à la fois », étapes, critères d'arrêt). Il ne tient **aucun état** entre deux tours : la continuité vient de la session ou de l'historique renvoyé (sections 1 et 2). **Certitude : élevée.**
   - Le même texte peut être envoyé par ACTA dans `instructions`, à chaque tour, sans skill ni outil. C'est ce qu'ACTA fait déjà pour les usages actuels (AS26-AS27). **Certitude : élevée.**
   - Lire un skill par outil coûte au moins un **appel au modèle supplémentaire** par tour (le modèle décide d'appeler `skill_view`, puis répond). Le ticket 02 jugeait les appels d'outils d'un petit modèle sans carte graphique « lents et peu fiables » (ADR-0022, option a). **Certitude : moyenne** (pas de mesure d'un tour avec skill).
6. **Skills fournis avec Hermes** : Hermes copie d'office ses skills fournis dans son dossier de données (douze dossiers constatés au ticket 10). Faute d'outil, le modèle ne peut ni les lister ni les lire. `hermes skills opt-out` (marqueur `.no-bundled-skills`) empêche cette copie. **Certitude : élevée.**

## 4. Coût en temps d'un tour court

**Bases** (aucune nouvelle mesure)

- Ticket 02 (`qwen3.5:9b`, Ollama direct, sans carte graphique, sans réflexion) : le modèle **lit ~40 tokens/s et écrit ~5 tokens/s**. Exemple : « Faire le point », 1 991 tokens lus et 516 écrits en 2 min 37 s.
- Ticket 10 (même modèle, à travers Hermes v0.23.4) : Hermes ajoute ~600 tokens à lire, soit ~15 s. « Faire le point » : 2 583 tokens lus, 356 écrits, 145 s pour le modèle, 151 s pour ACTA.
- Ticket 01 de `.scratch/mise-a-jour-hermes/` (modèle actuel `batiai/gemma4-26b:iq4`, Hermes v1.0.0) : **41 s** pour un « Faire le point » court sans réflexion, 108 s avec réflexion. Seule mesure disponible avec le modèle actuel.
- Réflexion : environ **trois fois** plus long (ticket 02 : 23 min 24 s contre 7 min 05 s).

**Estimation pour `qwen3.5:9b`** (calcul, pas une mesure) : durée ≈ tokens lus / 40 + tokens écrits / 5.

| Tour court | Lu (tokens) | Écrit (tokens) | Durée estimée |
|---|---|---|---|
| Premier tour, petite initiative | ~3 000 (prompt Hermes, instructions, données) | ~100 (une ou deux questions) | ~75 s + ~20 s ≈ **1 min 30 s** |
| Tour 5, initiative avec page longue | ~6 000 (données + 4 tours de ~250 tokens) | ~100 | ~150 s + ~20 s ≈ **3 min** |
| Même tour si le début du prompt est déjà en cache | ~300 nouveaux | ~100 | ~8 s + ~20 s ≈ **30 s** |

- **L'écriture domine pour une réponse longue, la lecture pour une réponse courte.** Pour un tour court, relire tout le contexte coûte plus cher que d'écrire la question. **Certitude : moyenne** (extrapolé des débits du ticket 02).
- **Réutilisation du début du prompt.** Ollama demande au moteur de garder le début du prompt en cache d'une requête à l'autre (`"cache_prompt": true`, `llm/llama_server.go`, ligne 2377, branche `main`), ce qui éviterait de relire un historique inchangé. Le gain réel est **incertain** : il dépend de la version d'Ollama du serveur, du fait qu'aucune autre demande n'ait occupé le modèle entre deux tours (une seule file pour tous, ticket 02), et de l'architecture hybride de `qwen3.5:9b` (attention linéaire, fiche Qwen), dont la réutilisation du cache n'a pas été vérifiée. Le même effet vaut que l'historique soit tenu par ACTA ou par Hermes : dans les deux cas, Ollama reçoit tout le texte à chaque tour. **Certitude : faible.**
- **Attente dans la file** : un tour attend la fin des demandes en cours. Avec le parallélisme à 1 (ADR-0022, point 4), une demande de 2 à 10 minutes devant lui s'ajoute à sa durée (ticket 02, constat 6). **Certitude : élevée** pour le mécanisme.
- **Avec le modèle actuel** (`batiai/gemma4-26b:iq4`), la seule mesure (41 s pour une réponse courte) laisse penser qu'un tour court serait plus rapide, mais aucun débit de lecture ou d'écriture n'a été mesuré pour ce modèle. **Certitude : faible.** Une mesure ciblée relève du ticket 06 (charge du serveur).

## Ce que cette recherche ne tranche pas

- Le choix entre continuité tenue par ACTA (`conversation_history`) et par Hermes (session gardée) : ticket 05.
- Une éventuelle évolution de l'ADR-0022 (point 8, suppression immédiate de la session ; point 7, skills) ou d'AS1, AS26 et AS36 : nouvel ADR à proposer si le ticket 05 le demande.
- Le modèle de référence pour les mesures du questionnement (`qwen3.5:9b` ou celui installé) : à confirmer par la responsable.
