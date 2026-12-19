# ADR-0036 — Appels directs à Ollama : la taille de contexte inscrite dans le modèle

- **Statut** : accepté (validé par la responsable fonctionnelle le 19.12.2026)
- **Date** : 2026-12-19

## Contexte

L'ADR-0035 (point 7) veut que les appels directs à Ollama demandent « le même
contexte que Hermes (65 536 tokens) », pour ne pas faire recharger le modèle
entre une demande du premier lot et un appel direct (ticket 06, constat 8).

La vérification du ticket 12 (18.12.2026, Ollama 0.40.21) a montré que Hermes
ne travaille pas à 65 536 tokens :

- Hermes appelle Ollama par son interface compatible OpenAI (`OLLAMA_URL/v1`).
  Sur cette interface, Ollama **ignore la taille de contexte demandée**, que ce
  soit sans réglage, avec `options.num_ctx` ou avec `num_ctx` à la racine. Les
  réglages `context_length` et `ollama_num_ctx` de `hermes/config.yaml` sont donc
  sans effet.
- Ollama y applique la taille de contexte **inscrite dans le modèle**, et non
  `OLLAMA_CONTEXT_LENGTH` (65 536 sur le serveur) ni le maximum du modèle.
  Pour `batiai/gemma4-26b:iq4`, c'est le paramètre `num_ctx 131072` lu par
  `/api/show`, alors que son maximum est de 262 144.
- Résultat : chaque bascule entre une demande par Hermes (131 072) et un appel
  direct à 65 536 recharge le modèle, en 13,7 à 14,9 s.

Options présentées à la responsable fonctionnelle : (a) les appels directs
prennent le contexte réel de Hermes ; (b) chercher à faire passer Hermes par
l'interface native d'Ollama ; (c) accepter le rechargement. Elle a retenu (a)
le 19.12.2026.

## Décision

1. **Remplace le point 7 de l'ADR-0035.** Les appels directs à Ollama (avis
   d'orientation, tours et conclusion d'une séance) demandent la **taille de
   contexte inscrite dans le modèle** en service, celle qu'Ollama applique aux
   demandes de Hermes. Aujourd'hui, avec `batiai/gemma4-26b:iq4`, c'est
   **131 072 tokens**.
2. **Lue, pas recopiée.** ACTA lit cette valeur (paramètre `num_ctx` rendu par
   `/api/show` d'Ollama) pour le modèle du Réglage d'installation « modèle de
   l'assistant » (ADR-0029). Ainsi, un changement de modèle ne fait pas revenir
   le rechargement.
3. **Sans valeur dans le modèle**, l'appel direct n'impose aucune taille de
   contexte : Ollama applique sa valeur par défaut.
4. **Hermes et le premier lot sont inchangés** (ADR-0022, ADR-0035, point 1).

## Conséquences

- **Positif.**
  - Plus de rechargement du modèle entre une demande du premier lot et un appel
    direct, ni après un changement de modèle.
  - Rien ne change pour Hermes, ni pour sa configuration, ni pour le premier lot.
- **Négatif.**
  - La mémoire occupée par le modèle passe de 14 à 15 Go. C'est déjà le cas à
    chaque demande par Hermes depuis le début.
  - ACTA dépend d'une particularité d'Ollama (l'interface `/v1` ignore la taille
    demandée) et lit une valeur de plus à Ollama.
- **À surveiller.**
  - À chaque mise à jour d'Ollama : vérifier que `/v1` applique toujours la
    taille inscrite dans le modèle. Si Ollama se met à respecter celle de Hermes
    (65 536), revenir à une même valeur fixe des deux côtés, par un nouvel ADR.
  - Le plafond de données des demandes (ADR-0035, point 8) reste très en deçà
    de cette taille : il ne change pas.
  - Les réglages de contexte de `hermes/config.yaml` sont trompeurs tant
    qu'Ollama les ignore.

> Rappel : un ADR accepté n'est jamais modifié de sa propre initiative. Pour le
> faire évoluer, on propose un nouvel ADR et on attend une validation explicite.
