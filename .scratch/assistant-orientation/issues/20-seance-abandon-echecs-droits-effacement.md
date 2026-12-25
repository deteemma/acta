# 20: Séance : abandon, échecs, droits et effacement

**What to build:** Le BA peut abandonner sa séance ou l'effacer avec sa note ; un tour ou une conclusion qui échoue se renvoie ; une séance devient en lecture seule quand l'initiative est archivée ou que son auteur devient lecteur, et masquée s'il quitte l'initiative.

**Blocked by:** 19 — Conclusion et notes de séance

**Status:** done (validé par la responsable fonctionnelle le 25.12.2026, sur acta.localhost)

Règles : [spécification](../spec.md) AO5 et AO6 (pour les tours), AO41 à AO43, AO45, AO48 ; textes d'AO59 (abandon, échec, lecture seule, confirmations).

- [x] « Abandonner la séance », avec sa confirmation : séance terminée sans conclusion ni note, tour en file annulé, « Séance abandonnée, sans conclusion. », lisible et effaçable (AO41).
- [x] Échec d'un tour ou de la conclusion (délai, plafond, indisponibilité, réponse inexploitable) : « Ce tour n'a pas abouti : {raison}. » et « Renvoyer » ; tour échoué non compté ; aucune relance automatique ; Ollama injoignable avant l'envoi : « Assistant momentanément indisponible… » (AO5, AO6, AO42).
- [x] Droits revérifiés au début du traitement et avant d'enregistrer ; initiative archivée ou auteur devenu lecteur : lecture seule avec son texte, abandon et effacement possibles, tour en file annulé, retour à la normale si l'initiative est désarchivée ou l'auteur redevient contributeur (AO43).
- [x] Auteur parti : séance et notes masquées, réapparition s'il redevient membre ; initiative supprimée : tout supprimé (AO43, AO45).
- [x] « Effacer la séance », avec sa confirmation : séance, tours, conclusion, note et écartées de cette séance effacées définitivement ; un tour en file est annulé d'abord ; les éléments retenus restent (AO32, AO45, AO48).
- [x] Section de `scripts/roles/` : lecture seule pour un auteur devenu lecteur, rien de visible après départ.
- [x] Textes en français et en anglais.
- [x] Validation à la main : abandon, échec provoqué (Ollama arrêté), initiative archivée en cours de séance, effacement.

## Compte rendu (25.12.2026)

**Décisions de la responsable fonctionnelle, le 25.12.2026** (reportées dans la spécification : AO5, AO43, AO44)
- Une séance ouverte en lecture seule s'ouvre par la liste de l'écran de son thème.
- Cette liste s'appelle « Mes séances sur ce thème » et réunit les séances conclues et abandonnées.
- Adresse d'Ollama retirée : un tour En attente échoue, « assistant indisponible ».

**Essai local** : avec un remplaçant d'Ollama aux réponses toutes prêtes, à travers le vrai traitement de fond. Réponse inexploitable puis « Renvoyer » ; Ollama arrêté puis rétabli, le tour parti seul ; initiative archivée, puis abandon et effacement en lecture seule ; abandon pendant la réponse, appel coupé ; initiative archivée depuis un second onglet, panneau ouvert. Séances d'essai effacées, initiative désarchivée.

**Contrôles** : tests `shared`, `api` et `web`, types et lint réussis ; permissions réussies avec et sans `OLLAMA_URL` (section 47).

**Revue, corrigé**
- Les droits de l'auteur sont lus avec la séance : si l'initiative est archivée par quelqu'un d'autre pendant que le panneau est ouvert, il passe en lecture seule à la relecture suivante, au plus tard quand un envoi est refusé.
- Un tour en file dont l'auteur a perdu ses droits est annulé à chaque passage, même derrière une file pleine ou avec Ollama injoignable.
- En lecture seule, le panneau n'affiche plus « votre demande partira dès son retour » ni « Erreur 403 ».
- L'effacement par un auteur devenu lecteur est contrôlé sur les deux barrières (section 47).
- Code : nom de méthode trompeur, paramètres regroupés, type du panneau nommé.

**Points d'interprétation, confirmés par la responsable fonctionnelle le 25.12.2026** (reportés dans la spécification : AO41, AO42, AO45)
- « Effacer la séance » est proposé aussi sur une séance ouverte, sans l'abandonner d'abord.
- Un tour annulé pour droits perdus se renvoie aussi, une fois les droits retrouvés ; AO42 ne parle que d'un tour échoué.
- Abandonner ou effacer coupe l'appel en cours à Ollama.
- Textes nouveaux : « Ce tour a été annulé : l'initiative était archivée ou vous n'y étiez plus contributeur. », « Cette séance a été effacée : sa proposition n'est plus disponible. », « Séance ouverte, en lecture seule », « Séance abandonnée le {date} ».
