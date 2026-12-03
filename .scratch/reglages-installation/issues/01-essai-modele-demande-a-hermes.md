# 01: Essai — Hermes respecte-t-il le modèle demandé ?

**What to build:** Rien de livré. Un essai établit si Hermes, dans la version épinglée par ACTA (v0.23.4), utilise le modèle indiqué dans une demande `POST /v1/runs` plutôt que celui de `hermes/config.yaml`. Le résultat décide du ticket 04.

**Status:** done (validé par la responsable fonctionnelle le 02.12.2026)

Règles : [spécification](../spec.md) RI3 ; ADR-0029.

Contexte : la documentation de Hermes annonce un champ `model` sur `POST /v1/runs`, mais le signalement [#33072](https://github.com/NousResearch/hermes-agent/issues/33072) indique qu'il est ignoré (renvoyé par `GET /v1/runs/{id}`, mais l'agent garde le modèle par défaut).

- [x] Par le tunnel vers l'instance Hermes du serveur : une demande sans modèle, une avec un modèle inexistant, une avec le nom exact du modèle installé (un seul modèle est installé dans Ollama).
- [x] Preuve prise du côté d'Ollama : c'est Ollama qui refuse le modèle inexistant (`HTTP 404`).
- [x] `direct_model_requests` : sans objet, `/v1/runs` respecte le modèle sans cette option.
- [x] Résultat consigné ci-dessous : **respecté**.
- [x] Aucune modification du dépôt hors de ce fichier.

## Commentaires

### 02.12.2026 — Résultat de l'essai

Trois demandes `POST /v1/runs` envoyées à l'instance Hermes du serveur (v0.23.4), par le tunnel ouvert par la responsable fonctionnelle, avec la réflexion coupée comme dans ACTA :

| Demande | Champ `model` | Résultat |
|---|---|---|
| Témoin | absent | terminée, réponse « Greetings. » (modèle de `config.yaml`) |
| Modèle inexistant | `modele-inexistant-essai:test` | échouée : `Provider said: HTTP 404: model 'modele-inexistant-essai:test' not found` |
| Modèle installé | `batiai/gemma4-26b:iq4` | terminée, réponse « Greetings. », `route_source: raw_request` |

**Conclusion : Hermes v0.23.4 transmet à Ollama le modèle demandé dans `POST /v1/runs`.** Le refus vient d'Ollama, qui a donc reçu le nom demandé : le signalement #33072 ne s'applique pas à cette version. Le ticket 04 peut se faire.

À retenir pour le ticket 04 : un nom de modèle faux fait échouer la demande (`status: failed`) au lieu de retomber sur le modèle par défaut ; ACTA l'affiche déjà comme une absence de réponse (RI14).

Les trois sessions d'essai ont été supprimées de Hermes (`DELETE /api/sessions/…`, réponse 200). Rien n'a été modifié sur le serveur.
