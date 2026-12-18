# 12: Vérifications sur Ollama

**What to build:** Avant toute construction, vérifier sur le PC et en production les trois points dont dépend l'appel direct d'Ollama par l'API (ADR-0035), et rapporter le résultat à la responsable fonctionnelle. Un résultat contraire est rapporté sans contournement inventé.

**Blocked by:** —

**Status:** ready-for-agent

Règles : [spécification](../spec.md), « Points de vigilance » 1 à 3 ; ADR-0035, points 1, 6 et 7. Données d'essai : initiatives fictives de [`mesures-06/`](../mesures-06/) seulement, jamais une initiative réelle.

- [ ] **Réponse structurée** : avec `batiai/gemma4-26b:iq4`, sans réflexion, Ollama rend une réponse conforme à un schéma JSON (format structuré d'Ollama) pour un avis d'orientation (trois parties, propositions avec sorte et champs du ticket 01, point 4) et pour une conclusion de séance ; au moins cinq essais par cas, sur l'initiative jeune et l'avancée ; noter le taux de réponses conformes.
- [ ] **Durée** : comparer avec les 2 min 45 s d'un avis Rapide et la minute d'une conclusion du ticket 06.
- [ ] **Réseau** : un conteneur branché au réseau `assistant-modele` (comme le sera l'API) joint Ollama et n'atteint pas Internet ; sur le PC et en production.
- [ ] **Contexte du modèle** : un appel direct avec 65 536 tokens, alternant avec une demande par Hermes, ne fait plus recharger le modèle (ticket 06, constat 8).
- [ ] Fichiers d'essai effacés du serveur ; scripts et résultats bruts versés dans `.scratch/assistant-orientation/verifications-12/`.
- [ ] Compte rendu dans ce ticket, avec une recommandation sur le schéma à retenir pour les tickets 14 et 19.
