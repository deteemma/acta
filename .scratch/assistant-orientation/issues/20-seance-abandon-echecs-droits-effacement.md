# 20: Séance : abandon, échecs, droits et effacement

**What to build:** Le BA peut abandonner sa séance ou l'effacer avec sa note ; un tour ou une conclusion qui échoue se renvoie ; une séance devient en lecture seule quand l'initiative est archivée ou que son auteur devient lecteur, et masquée s'il quitte l'initiative.

**Blocked by:** 19 — Conclusion et notes de séance

**Status:** ready-for-agent

Règles : [spécification](../spec.md) AO5 et AO6 (pour les tours), AO41 à AO43, AO45, AO48 ; textes d'AO59 (abandon, échec, lecture seule, confirmations).

- [ ] « Abandonner la séance », avec sa confirmation : séance terminée sans conclusion ni note, tour en file annulé, « Séance abandonnée, sans conclusion. », lisible et effaçable (AO41).
- [ ] Échec d'un tour ou de la conclusion (délai, plafond, indisponibilité, réponse inexploitable) : « Ce tour n'a pas abouti : {raison}. » et « Renvoyer » ; tour échoué non compté ; aucune relance automatique ; Ollama injoignable avant l'envoi : « Assistant momentanément indisponible… » (AO5, AO6, AO42).
- [ ] Droits revérifiés au début du traitement et avant d'enregistrer ; initiative archivée ou auteur devenu lecteur : lecture seule avec son texte, abandon et effacement possibles, tour en file annulé, retour à la normale si l'initiative est désarchivée ou l'auteur redevient contributeur (AO43).
- [ ] Auteur parti : séance et notes masquées, réapparition s'il redevient membre ; initiative supprimée : tout supprimé (AO43, AO45).
- [ ] « Effacer la séance », avec sa confirmation : séance, tours, conclusion, note et écartées de cette séance effacées définitivement ; un tour en file est annulé d'abord ; les éléments retenus restent (AO32, AO45, AO48).
- [ ] Section de `scripts/roles/` : lecture seule pour un auteur devenu lecteur, rien de visible après départ.
- [ ] Textes en français et en anglais.
- [ ] Validation à la main : abandon, échec provoqué (Ollama arrêté), initiative archivée en cours de séance, effacement.
