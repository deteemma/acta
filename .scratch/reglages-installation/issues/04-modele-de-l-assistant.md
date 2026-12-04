# 04: Modèle de l'assistant

**What to build:** Dans l'onglet « Assistant », tout administrateur remplace le modèle d'IA utilisé par l'assistant. ACTA l'indique à Hermes à chaque demande. Ticket abandonné (`wontfix`) si l'essai du ticket 01 montre que Hermes ignore le modèle demandé.

**Blocked by:** 01 — Essai : modèle demandé à Hermes ; 02 — Réglages d'installation et adresse de l'assistant

**Status:** ready-for-agent

Règles : [spécification](../spec.md) RI3 à RI7, RI10, RI14 ; ADR-0029.

- [ ] L'API reçoit `OLLAMA_MODEL` du `.env` (`compose.yaml`) comme valeur du fichier.
- [ ] Modèle effectif envoyé à Hermes à chaque demande ; une demande en cours garde l'ancien modèle (RI5).
- [ ] Saisie libre, champ non vide (RI14).
- [ ] Origine de la valeur, retour à la valeur du fichier et historique, comme au ticket 02.
- [ ] Tous les libellés en français et en anglais (ADR-0013).
- [ ] Image Docker reconstruite pour la validation sur acta.localhost.

## Commentaires

### 03.12.2026 — Modifications en attente, à reprendre dans ce ticket

Décision de la responsable fonctionnelle : trois fichiers modifiés avant le ticket 02 et non commités sont repris ici. Ils changent le modèle d'Ollama par défaut de `gemma4:26b` en `batiai/gemma4-26b:iq4`, le seul modèle installé sur le serveur (voir l'essai du ticket 01) :

- `.env.example` : `OLLAMA_MODEL=batiai/gemma4-26b:iq4` ;
- `compose.yaml` : valeur par défaut de `OLLAMA_MODEL` pour le service `assistant` ;
- `INSTALL.md` (§ 7.1 et 7.2) : modèle par défaut cité.
