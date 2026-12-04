# 04: Modèle de l'assistant

**What to build:** Dans l'onglet « Assistant », tout administrateur remplace le modèle d'IA utilisé par l'assistant. ACTA l'indique à Hermes à chaque demande. Ticket abandonné (`wontfix`) si l'essai du ticket 01 montre que Hermes ignore le modèle demandé.

**Blocked by:** 01 — Essai : modèle demandé à Hermes ; 02 — Réglages d'installation et adresse de l'assistant

**Status:** done (validé par la responsable fonctionnelle le 04.12.2026)

Règles : [spécification](../spec.md) RI3 à RI7, RI10, RI14 ; ADR-0029.

- [x] L'API reçoit `OLLAMA_MODEL` du `.env` (`compose.yaml`) comme valeur du fichier.
- [x] Modèle effectif envoyé à Hermes à chaque demande ; une demande en cours garde l'ancien modèle (RI5).
- [x] Saisie libre, champ non vide (RI14).
- [x] Origine de la valeur, retour à la valeur du fichier et historique, comme au ticket 02.
- [x] Tous les libellés en français et en anglais (ADR-0013).
- [x] Image Docker reconstruite pour la validation sur acta.localhost.

## Commentaires

### 03.12.2026 — Modifications en attente, à reprendre dans ce ticket

Décision de la responsable fonctionnelle : trois fichiers modifiés avant le ticket 02 et non commités sont repris ici. Ils changent le modèle d'Ollama par défaut de `gemma4:26b` en `batiai/gemma4-26b:iq4`, le seul modèle installé sur le serveur (voir l'essai du ticket 01) :

- `.env.example` : `OLLAMA_MODEL=batiai/gemma4-26b:iq4` ;
- `compose.yaml` : valeur par défaut de `OLLAMA_MODEL` pour le service `assistant` ;
- `INSTALL.md` (§ 7.1 et 7.2) : modèle par défaut cité.

### 04.12.2026 — Réalisation

- Le modèle effectif est lu avant chaque envoi et part dans la demande `POST /v1/runs` (champ `model`). Il est fixé chez Hermes pour tout le travail : une demande En cours n'est jamais renvoyée et se termine avec le modèle de son envoi (RI5).
- `compose.yaml` donne à l'API la même valeur par défaut qu'au service `assistant` (`batiai/gemma4-26b:iq4`) : avec Docker, le fichier donne donc toujours un modèle.
- Migration 0055 : le modèle rejoint les réglages admis et se lit par le traitement de fond, sans l'auteur ni l'historique.
- `scripts/roles/38-reglages-d-installation.mjs` : contrôles du modèle (non-administrateurs refusés, champ vide refusé, remplacement puis retour au fichier) ; lignes de test retirées en fin de section, comme au ticket 02.

### 04.12.2026 — Questions à la responsable fonctionnelle

Deux cas sans règle écrite, presque impossibles avec Docker (le fichier donne toujours un modèle par défaut), traités provisoirement ainsi :

1. **Aucun modèle, ni dans le fichier ni dans l'Administration** : ACTA n'indique pas de modèle et Hermes garde celui de sa propre configuration. À confirmer.
2. **« Revenir à la valeur du fichier » quand le fichier ne donne pas de modèle** : permis (pour l'adresse, c'est refusé depuis le 02.12.2026). À confirmer ou à refuser comme pour l'adresse.

### 04.12.2026 — Décisions de la responsable fonctionnelle

1. **Aucun modèle, ni dans le fichier ni dans l'Administration** : confirmé, ACTA n'indique pas de modèle et Hermes garde celui de sa configuration.
2. **« Revenir à la valeur du fichier » quand le fichier ne donne pas de modèle** : refusé, comme pour l'adresse, avec le message « Le fichier de configuration ne donne pas de modèle : en y revenant, l'assistant n'aurait plus de modèle choisi. »
