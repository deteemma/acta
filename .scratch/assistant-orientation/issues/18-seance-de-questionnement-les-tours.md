# 18: Séance de questionnement : les tours

**What to build:** Depuis l'écran d'un thème ou depuis l'avis d'orientation, un propriétaire ou un contributeur lance une séance de questionnement privée sur ce thème. Dans un panneau latéral, l'assistant pose de 1 à 3 questions par tour, 5 tours au plus ; le BA répond librement. Chaque tour passe dans la file comme une demande et produit un avis non lu. « Conclure maintenant » est présent mais la conclusion arrive au ticket 19 ; abandon, échecs et effacement au ticket 20.

**Blocked by:** 14 — L'avis d'orientation de bout en bout

**Status:** ready-for-agent

Règles : [spécification](../spec.md) AO33 à AO40, AO57 (séance), AO58 ; [ticket 05](05-questionnement-par-tours-deroulement.md), points 1 à 9 ; ADR-0035, points 2 et 3. Aspect et textes : variante B de la maquette (ticket 07, points 9 et 10). Guide : celui du ticket 13 s'il est validé, sinon le skill d'essai du ticket 10.

- [ ] « Être questionné sur ce thème » dans l'en-tête de l'écran de chaque thème 1 à 8 (pas « Hors des thèmes ») et dans l'avis ; « Reprendre la séance » si une séance est ouverte ; une séance ouverte par personne et par initiative, le bouton d'un autre thème ouvre la séance ouverte ; absent pour un lecteur et sur une initiative archivée (AO34).
- [ ] Panneau latéral par-dessus l'écran du thème, « Fermer » sans perdre la séance ; depuis l'avis, ouverture sur l'écran du thème désigné (AO35).
- [ ] Tours passés, « Sans réponse », tour en cours « Tour {n} sur 5 au plus », zones de réponse facultatives, « Envoyer mes réponses », attente dans la file (AO35, AO36).
- [ ] Données relues à chaque tour avec les droits de l'auteur : fiche, éléments du thème en détail, résumé chiffré du reste, tâches du thème, faits calculés (AO37).
- [ ] Message de chaque tour : guide (partie commune et partie du thème), données, notes de séance (vides jusqu'au ticket 19), historique, dernières réponses ; version du guide notée sur le tour (AO38, AO51).
- [ ] Langue de l'auteur à chaque tour (AO39).
- [ ] Un tour compte comme la demande non terminée de son auteur : refusé avec le message d'AS3 s'il en a une autre ; passe avant les avis d'orientation ; prêt, avis non lu qui ouvre le panneau (AO40).
- [ ] Après le 5e tour, seul « Conclure maintenant » reste proposé (AO36).
- [ ] Privée à son auteur, administrateur compris : RLS, `shared/src/roles.ts`, section de `scripts/roles/` (un autre membre et l'administrateur ne voient ni ne comptent la séance ; aucune séance dans les données d'un avis) (AO33, AO57, AO58).
- [ ] Textes en français et en anglais.
- [ ] Validation à la main : séance de trois tours sur l'initiative fictive, une demande en cours qui bloque un tour, vue d'un autre membre.
