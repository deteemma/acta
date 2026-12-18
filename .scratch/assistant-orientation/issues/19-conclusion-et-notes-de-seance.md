# 19: Conclusion et notes de séance

**What to build:** « Conclure maintenant », ou la décision de l'assistant, produit la conclusion de la séance : une synthèse, des propositions à retenir ou à écarter, et une note de séance gardée pour les séances suivantes de ce BA sur cette initiative.

**Blocked by:** 17 — Écarter une proposition ; 18 — Séance de questionnement : les tours

**Status:** ready-for-agent

Règles : [spécification](../spec.md) AO32, AO36 (conclusion demandée ou décidée), AO38 (partie conclusion), AO44, AO46 à AO48, AO57, AO58 ; [ticket 05](05-questionnement-par-tours-deroulement.md), points 6, 12, 17 et 18. Aspect et textes : ticket 07, point 11.

- [ ] « Conclure maintenant » envoie les réponses en cours avec la demande de conclusion ; l'assistant peut conclure plus tôt (AO36).
- [ ] Message de la conclusion : celui d'un tour, plus les propositions de l'avis d'orientation en cours (retenues, écartées, en attente), la liste des écartées de l'initiative et celle du BA, avec la consigne de ne rien reproposer ; réponse structurée selon le ticket 12 (AO38).
- [ ] Panneau : « Synthèse », « Ce que l'assistant propose » en cartes, avec « Retenir » et « Écarter » des tickets 16 et 17 (marques visibles de l'auteur seul) ; une séance conclue ne reçoit plus de tour (AO28, AO44).
- [ ] Écartée dans une séance : gardée pour ce BA et cette initiative, transmise à ses conclusions suivantes, jamais à l'avis ni à un autre BA ; retirée par « Revenir sur ce choix » (AO32).
- [ ] Note de séance rédigée à la conclusion, affichée avec son explication et « Effacer » ; toutes les notes de ce BA sur cette initiative envoyées à chaque tour de ses séances suivantes, sur tout thème (AO46 à AO48).
- [ ] Rien d'une séance dans l'avis d'orientation ; section de `scripts/roles/` : notes et écartées d'un BA invisibles des autres et de l'administrateur, absentes des données de l'avis (AO38, AO58).
- [ ] Textes en français et en anglais.
- [ ] Validation à la main : conclusion demandée, une proposition retenue et une écartée, seconde séance qui reprend la note.
