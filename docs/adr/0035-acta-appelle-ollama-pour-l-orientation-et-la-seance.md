# ADR-0035 — Avis d'orientation et séance : ACTA appelle Ollama directement et garde la mémoire

- **Statut** : accepté (validé par la responsable fonctionnelle le 18.12.2026)
- **Date** : 2026-12-18

## Contexte

L'ADR-0022 fait passer toute demande par Hermes et écarte « pour l'instant »
l'appel direct d'Ollama par ACTA. Il veut aussi une demande isolée, sans
mémoire (AS1, AS36), une session Hermes supprimée dès l'avis récupéré
(point 8), et au plus la lecture de skills comme outils (point 7), réduite à
« aucun skill ni aucun outil » au premier lot (AS26, AS36).

La carte « l'assistant qui oriente le BA » a décidé une **séance de
questionnement** par tours, avec une mémoire par BA et par initiative, et un
**guide de l'assistant** écrit par l'équipe (tickets 05, 10 et 11). L'essai du
14.12.2026 (ticket 10) a comparé Hermes et l'appel direct d'Ollama :

- qualité et durées équivalentes ;
- une session Hermes supprimée laisse son texte dans les fichiers de Hermes
  jusqu'au redémarrage ;
- lire le guide par l'outil `skill_view` porte le premier tour à 190 s, au-delà
  du seuil de 3 minutes ;
- les tours renvoyés par ACTA suffisent à reprendre une séance.

La responsable a choisi le repli avec Ollama direct pour la séance (ticket 10)
et pour l'avis d'orientation (ticket 08, Q1), mesurés tous deux en appel direct
(ticket 06).

## Décision

1. **Appel direct.** Pour l'avis d'orientation, les tours et la conclusion d'une
   séance, l'API d'ACTA appelle **Ollama directement**, sans Hermes. Les
   demandes du premier lot continuent de passer par Hermes, selon l'ADR-0022.
2. **Sans état.** Chaque appel envoie tout ce qu'il faut : instructions, guide,
   données lues, notes de séance et historique de la séance. Ollama ne garde
   rien entre deux appels ; aucune session n'existe hors de la base d'ACTA.
3. **Mémoire tenue par ACTA.** Remplace, pour la séance, « demande isolée »
   (AS1) et « sans mémoire » (ADR-0022, AS36) : la séance garde ses tours, et
   ses notes de séance sont gardées par ACTA pour ce BA et cette initiative,
   avec les droits habituels, visibles de lui seul et effaçables par lui.
   Effacer dans ACTA suffit à tout faire disparaître.
4. **Guides dans les instructions.** Remplace « aucun skill ni aucun outil »
   (AS26, AS36) pour ces usages : les deux guides de l'assistant, versés au
   dépôt avec leur version, sont envoyés par ACTA dans les instructions. Le
   modèle n'a aucun outil. Les guides ne s'améliorent que hors de
   l'application, sur validation de la responsable fonctionnelle.
5. **Lecture inchangée.** Les données restent assemblées par ACTA avec les
   droits applicables (ADR-0022, point 1 ; ADR-0034, point 2) et présentées
   comme des données, jamais comme des consignes. Le modèle n'a aucun accès à
   ACTA.
6. **Réseau.** Remplace, dans le point 9 de l'ADR-0022, « un réseau interne
   relie Hermes et Ollama » : le réseau interne `assistant-modele`, sans accès à
   Internet, relie Hermes, Ollama **et l'API d'ACTA**. L'API reçoit l'adresse
   d'Ollama par la variable `OLLAMA_URL` (ADR-0007).
7. **Contexte du modèle.** Les appels directs demandent le même contexte que
   Hermes (65 536 tokens), pour ne pas faire recharger le modèle.
8. **File et limites communes.** Ces appels passent par la file d'ACTA
   (ADR-0022, point 3), avec le même parallélisme, le même délai maximal et le
   même plafond de données que les demandes en mode Rapide.
9. **Facultatif.** Sans adresse d'Ollama donnée à l'API, ACTA ne propose ni
   avis d'orientation, ni passage de nuit, ni séance ; les demandes du premier
   lot fonctionnent toujours si Hermes est installé (ADR-0022, point 12).

## Conséquences

- **Positif.**
  - Rien d'une séance ne reste hors de la base d'ACTA : l'effacement est sans
    trace, ce que la session Hermes ne tenait pas.
  - Un tour court (15 à 25 s) et un premier tour sans lecture d'outil.
  - Les guides se relisent et se versionnent comme le reste du code.
- **Négatif.**
  - Deux chemins vers le modèle coexistent : Hermes pour le premier lot, Ollama
    direct pour l'avis d'orientation et la séance.
  - L'API rejoint un réseau de plus et dépend directement de l'interface
    d'Ollama.
  - ACTA renvoie tout l'historique à chaque tour, borné par le contexte du
    modèle et par le plafond de données.
- **À surveiller.**
  - La fiabilité d'une réponse structurée du modèle (cartes de propositions).
  - Les versions d'Ollama : relire son interface d'appel à chaque mise à jour.
  - Si Hermes ne sert plus qu'au premier lot, la question de faire passer
    aussi les demandes par l'appel direct, par un nouvel ADR.

> Rappel : un ADR accepté n'est jamais modifié de sa propre initiative. Pour le
> faire évoluer, on propose un nouvel ADR et on attend une validation explicite.
