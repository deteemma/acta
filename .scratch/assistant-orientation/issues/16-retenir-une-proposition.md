# 16: Retenir une proposition

**What to build:** Sur une carte de l'avis d'orientation, « Retenir » ouvre le formulaire de création habituel de l'élément, prérempli par la proposition. Enregistré, l'élément porte définitivement la mention « proposé par l'assistant » et la carte passe à « Retenue ». Le même mécanisme servira à la conclusion de séance (ticket 19).

**Blocked by:** 14 — L'avis d'orientation de bout en bout

**Status:** ready-for-agent

Règles : [spécification](../spec.md) AO21, AO25 à AO27, AO29, AO57 (retenir), AO58 ; [ticket 01](01-contenu-propose-par-l-assistant.md), points 4 à 11. Aspect et textes : ticket 07, points 5, 6 et 8.

- [ ] « Retenir » sur les six sortes (partie prenante, besoin, exigence, Question, Risque, Action) ouvre le formulaire habituel prérempli avec les champs du ticket 01, point 4, modifiable, avec la phrase d'introduction et la mention « proposé par l'assistant » (AO26).
- [ ] Rien n'est créé avant l'enregistrement ; « Annuler » ramène à l'avis (AO26).
- [ ] Propositions liées : élément existant prérempli ; proposition citée non retenue : texte « Cite une autre proposition de cet avis… », champ vide ; une fois retenue, lien prérempli avec l'élément créé (AO25).
- [ ] Élément créé : mention fixe « proposé par l'assistant », visible de tous, non modifiable, sans lien vers l'avis ; version du guide gardée sans affichage ; l'historique de création dit qui et quand (AO27).
- [ ] Carte « Retenue » avec la référence de l'élément, ou « élément supprimé » ; ne se retient pas deux fois (AO26).
- [ ] Retenir compte comme un changement pour le passage de nuit (AO8).
- [ ] Droit de création habituel ; lecteur et initiative archivée : pas de bouton ; vérifié côté API et RLS ; section de `scripts/roles/` (AO29, AO57, AO58).
- [ ] L'API du mobile renvoie la mention sans rien retirer ; un APK ancien l'ignore.
- [ ] Textes en français et en anglais.
- [ ] Validation à la main : une proposition de chaque sorte, une proposition liée, un lecteur.
