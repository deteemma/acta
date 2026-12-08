# 01: Passage à Hermes Agent v1.0.0

**What to build:** Faire tourner l'assistant d'ACTA (`acta-assistant-1`) et l'instance Hermes personnelle du serveur (`hermes-agent`, avec hermes-webui) sur la même image, Hermes Agent v1.0.0 (publiée le 08.12.2026). Aujourd'hui, les deux tournent sur la v0.23.4. Les vérifications exigées par l'ADR-0022 (« À surveiller » : outils, mémoire, journaux) et l'ADR-0023 (« À surveiller » : rien hors de `/opt/data`, réglages appliqués) sont faites ci-dessous. Rien ne change pour l'utilisateur d'ACTA.

**Blocked by:** aucun

**Status:** done (validé par la responsable fonctionnelle le 08.12.2026)

## Changements dans le dépôt (branche `mise-a-jour-hermes-v1`)

- `compose.yaml` : image du service `assistant` épinglée par empreinte sur la v1.0.0, `nousresearch/hermes-agent@sha256:f990faa486dcc365a8ac2e7751059926aab05c20780c3d13c802895a913a0eb7`. C'est l'empreinte des étiquettes `v1.0.0`, `latest` et `stable` sur Docker Hub le 08.12.2026.
- `hermes/config.yaml` : commentaire de vérification mis à jour, réglages inchangés.

## Essai du 08.12.2026 sur le serveur

L'essai s'est fait à l'écart de la production, dans un conteneur d'essai monté comme le service `assistant` : mémoire vive, `hermes/config.yaml` en lecture seule, réseau interne sans Internet. Un relais consignait tout ce que Hermes envoyait au modèle. Les demandes reprenaient la forme exacte de celles d'ACTA. Script et corps des demandes : `.scratch/mise-a-jour-hermes/essai/`. Le conteneur d'essai a été supprimé ensuite.

| Point vérifié | Résultat |
|---|---|
| Démarrage | Prêt en 21 s ; 390 Mo de mémoire, 6 Mo de mémoire vive occupés sur 512. |
| Appels d'ACTA : `POST /v1/runs`, `GET /v1/runs/{id}`, `POST /v1/runs/{id}/stop`, `DELETE /api/sessions/{id}` | **Conformes.** Mêmes réponses qu'avant : `run_id`, statuts `completed` et `cancelled`, `output` en texte, session supprimée puis 404. |
| Clé d'idempotence | **Conforme** : le même envoi rend le même travail (`"replayed": true`). |
| Modèle demandé par ACTA (ADR-0029) | **Pris en compte** : `batiai/gemma4-26b:iq4` dans la requête au modèle. |
| Réflexion (AS13) | **Conforme** : `think: false` sans réflexion ; avec réflexion, le modèle réfléchit (706 tokens produits contre 111). |
| Durées | 41 s pour « Faire le point » sans réflexion, 108 s pour une proposition avec réflexion. |
| Outils (AS26, AS36) | **Aucun** : les 26 jeux d'outils sont « non activés » et aucune requête au modèle ne contient de champ `tools`. |
| Mémoire, profil, skills (AS36) | **Absents du prompt** : le prompt système contient la présentation de Hermes, la consigne de l'API, l'environnement, puis les instructions d'ACTA. |
| Titre de session | **Aucun appel** : un seul appel au modèle par demande. |
| Mise en forme (AS27) | La consigne d'ACTA l'emporte toujours : réponse en liste à puces. |
| Journaux (ADR-0022, point 8) | **Conforme** : aucun journal ne cite le texte des demandes (`logging.level: WARNING` toujours appliqué). |
| Écritures hors de `/opt/data` (ADR-0023) | **Conforme pour les données** : le texte des demandes n'apparaît nulle part hors de `/opt/data`. La v1.0.0 écrit en plus dans la couche du conteneur : `/run/s6` (son nouveau superviseur, dont une copie des variables d'environnement, clé de l'API comprise), `/tmp/hermes-runtime` (vide) et `/tmp/node-compile-cache` (cache de code). Ces fichiers ne contiennent aucune donnée d'ACTA et disparaissent quand le conteneur est recréé, à chaque déploiement. |
| Après suppression d'une session | Comme en v0.23.4, le texte reste dans les pages libérées de `state.db`, et désormais aussi dans `runs_idempotency.db-wal`. Les deux sont dans `/opt/data`, en mémoire vive : c'est le cas déjà couvert par l'ADR-0023. |

**Messages nouveaux au démarrage, sans effet constaté :**
- « config predates version 12 » : Hermes ne réécrit pas la configuration (elle est en lecture seule), mais tous les réglages s'appliquent (tableau ci-dessus).
- « Default plugins not installed: catalog unreachable » : faute d'Internet, Hermes ne peut pas installer ses plugins par défaut. Il réessaiera à chaque démarrage, sans plus de succès, ce qui est voulu.
- Avertissements « API server network-accessible » et « data dir not on a persistent volume » : ils décrivent ce qui est voulu (réseau interne, mémoire vive).

## Mise en production (après validation)

1. Fusion dans `main`, étiquette `v1.7.1`, déploiement d'ACTA 1.7.1 (méthode habituelle). L'assistant est recréé sur la v1.0.0. Une demande en cours à ce moment-là échoue comme lors de tout redémarrage de l'assistant (ADR-0022, décision 5).
2. Instance personnelle `hermes-agent` (hors du dépôt ACTA, `/home/hermes/hermes-webui`) :
   - copie de sauvegarde du volume `hermes-webui_hermes-home` (configuration, sessions et mémoire de cette instance) ;
   - arrêt de `hermes-agent` et de `hermes-webui`, puis suppression du volume `hermes-webui_hermes-agent-src` (procédure de mise à jour de hermes-webui : sinon l'ancienne version reste masquée) ;
   - remise en route sur la même empreinte que l'assistant, puis vérification que hermes-webui (0.52.792, déjà à jour) dialogue avec l'agent.

## Questions à la responsable fonctionnelle

1. **Numéro de version.** Faut-il livrer ce changement en **1.7.1**, puisque seule l'image de l'assistant change ?
2. **Rester sur la même image.** L'instance personnelle suit `latest`, qui changera à la prochaine version de Hermes alors que l'assistant d'ACTA reste épinglé. Pour que les deux restent sur la même image, il faut aussi épingler l'instance personnelle sur l'empreinte, avec un petit fichier compose ajouté à côté du sien. Faut-il le faire ?
3. **Instance personnelle.** La v1.0.0 migrera sa configuration au premier démarrage, après la copie de sauvegarde. Y a-t-il des réglages, des sessions ou une mémoire de cette instance à vérifier en particulier après la mise à jour ?

## Commentaires

### 08.12.2026 — Décisions de la responsable fonctionnelle

1. Livraison en **1.7.1**.
2. Instance personnelle **épinglée** sur la même empreinte que l'assistant d'ACTA.
3. Rien de particulier à vérifier sur l'instance personnelle.

### 08.12.2026 — Mise en production

- ACTA 1.7.1 déployée : `acta-assistant-1` et `hermes-agent` tournent sur Hermes Agent v1.0.0 (`sha256:f990faa4…`). L'instance personnelle est épinglée par `/home/hermes/hermes-webui/docker-compose.image-epinglee.yml`.
- Assistant essayé par la responsable fonctionnelle dans ACTA en production : il fonctionne.
- Anciennes images (Hermes v0.23.4, Ollama 0.40.18, hermes-webui 0.52.751) et conteneur `ollama-ancien` supprimés à sa demande.
