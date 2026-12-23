# 16: Retenir une proposition

**What to build:** Sur une carte de l'avis d'orientation, « Retenir » ouvre le formulaire de création habituel de l'élément, prérempli par la proposition. Enregistré, l'élément porte définitivement la mention « proposé par l'assistant » et la carte passe à « Retenue ». Le même mécanisme servira à la conclusion de séance (ticket 19).

**Blocked by:** 14 — L'avis d'orientation de bout en bout

**Status:** ready-for-agent

Règles : [spécification](../spec.md) AO21, AO25 à AO27, AO29, AO57 (retenir), AO58 ; [ticket 01](01-contenu-propose-par-l-assistant.md), points 4 à 11. Aspect et textes : ticket 07, points 5, 6 et 8.

- [x] « Retenir » sur les six sortes (partie prenante, besoin, exigence, Question, Risque, Action) ouvre le formulaire habituel prérempli avec les champs du ticket 01, point 4, modifiable, avec la phrase d'introduction et la mention « proposé par l'assistant » (AO26).
- [x] Rien n'est créé avant l'enregistrement ; « Annuler » ramène à l'avis (AO26).
- [x] Propositions liées : élément existant prérempli ; proposition citée non retenue : texte « Cite une autre proposition de cet avis… », champ vide ; une fois retenue, lien prérempli avec l'élément créé (AO25).
- [x] Élément créé : mention fixe « proposé par l'assistant », visible de tous, non modifiable, sans lien vers l'avis ; version du guide gardée sans affichage ; l'historique de création dit qui et quand (AO27).
- [x] Carte « Retenue » avec la référence de l'élément, ou « élément supprimé » ; ne se retient pas deux fois (AO26).
- [x] Retenir compte comme un changement pour le passage de nuit (AO8).
- [x] Droit de création habituel ; lecteur et initiative archivée : pas de bouton ; vérifié côté API et RLS ; section de `scripts/roles/` (AO29, AO57, AO58).
- [x] L'API du mobile renvoie la mention sans rien retirer ; un APK ancien l'ignore.
- [x] Textes en français et en anglais.
- [ ] Validation à la main : une proposition de chaque sorte, une proposition liée, un lecteur.

## Commentaires

**Réalisation (23.12.2026)**, branche `assistant-orientation-16`, en attente de validation.

- Migration 0060 : l'avis reçoit un identifiant, renouvelé à chaque nouvel avis ; table des propositions retenues (gardées quand l'avis est remplacé, pour les chiffres du ticket 21) ; colonne « version du guide » sur les parties prenantes, besoins, exigences et tickets, qui vaut mention « proposé par l'assistant ». La base refuse une mention posée sans proposition retenue, et la garde à toute modification.
- Les cinq routes de création habituelles acceptent l'origine de la proposition ; l'API vérifie que la proposition est dans l'avis en vigueur, de la sorte créée, et pas encore retenue. Refus nouveaux : « Cette proposition n'est plus dans l'avis : un nouvel avis l'a remplacé. » et « Cette proposition a déjà été retenue. » (textes proposés, sans source dans la spécification).
- Question, Risque et Action s'ouvrent dans la fenêtre « Nouveau ticket », le type figé ; l'Action y a sa description, absente de la création rapide.
- Propositions liées (AO25) : la consigne au modèle demande désormais de citer une autre proposition de l'avis par son titre exact ; ACTA la reconnaît après les éléments existants. Les avis déjà produits n'ont pas de propositions liées.
- Choix à confirmer : une fois le formulaire enregistré, on reste sur l'avis (la carte passe à « Retenue », ce qui permet de retenir ensuite la proposition qui la cite) au lieu d'ouvrir l'élément créé comme une création ordinaire. La mention « proposé par l'assistant » s'affiche en tête de la fiche de l'élément.
- Vérifications : `pnpm lint`, `pnpm typecheck`, `pnpm test` (shared, api, web), `scripts/tester-roles.sh` (section 44) passent. L'avis n'étant pas proposé sur le poste (pas d'`OLLAMA_URL`), la lecture de l'avis par l'API n'a pas été rejouée par la section 44.
