# 17: Écarter une proposition

**What to build:** Sur une carte de l'avis d'orientation, « Écarter » grise la carte et la marque « Écartée par {nom}, {date} », visible de tous ceux qui voient l'avis ; « Revenir sur ce choix » l'annule. ACTA tient la liste des propositions écartées de l'initiative et la transmet aux avis suivants pour qu'elles ne soient pas reproposées.

**Blocked by:** 16 — Retenir une proposition

**Status:** ready-for-agent

Règles : [spécification](../spec.md) AO28 à AO31, AO8 (écarter n'est pas un changement), AO13 (liste transmise), AO57, AO58 ; [ticket 01](01-contenu-propose-par-l-assistant.md), point 12. Aspect et textes : ticket 07, point 7.

- [ ] « Écarter » : carte grisée, « Écartée par vous, aujourd'hui » pour soi, « Écartée par {nom}, le {date} » pour les autres ; « Revenir sur ce choix » (AO28).
- [ ] Même droit que pour retenir ; lecteur et initiative archivée : ni « Écarter » ni « Revenir sur ce choix » (AO29).
- [ ] Liste des écartées de l'initiative (sorte et titre), sans limite ; « Revenir sur ce choix » en retire la proposition (AO31).
- [ ] Liste envoyée à chaque nouvel avis avec la consigne de ne pas les reproposer (AO13, AO31) ; marques disparues avec l'avis remplacé, liste gardée (AO30).
- [ ] Écarter ou revenir sur ce choix ne déclenche pas de nouvel avis (AO8).
- [ ] RLS et `shared/src/roles.ts` ; section de `scripts/roles/` (AO57, AO58).
- [ ] Textes en français et en anglais.
- [ ] Validation à la main : écarter, revenir sur ce choix, vue d'un autre membre, liste présente dans les données de l'avis suivant.
