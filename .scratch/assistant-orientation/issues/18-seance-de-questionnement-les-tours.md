# 18: Séance de questionnement : les tours

**What to build:** Depuis l'écran d'un thème ou depuis l'avis d'orientation, un propriétaire ou un contributeur lance une séance de questionnement privée sur ce thème. Dans un panneau latéral, l'assistant pose de 1 à 3 questions par tour, 5 tours au plus ; le BA répond librement. Chaque tour passe dans la file comme une demande et produit un avis non lu. « Conclure maintenant » est présent mais la conclusion arrive au ticket 19 ; abandon, échecs et effacement au ticket 20.

**Blocked by:** 14 — L'avis d'orientation de bout en bout

**Status:** done (validé par la responsable fonctionnelle le 21.12.2026, sur acta.localhost)

Règles : [spécification](../spec.md) AO33 à AO40, AO57 (séance), AO58 ; [ticket 05](05-questionnement-par-tours-deroulement.md), points 1 à 9 ; ADR-0035, points 2 et 3. Aspect et textes : variante B de la maquette (ticket 07, points 9 et 10). Guide : celui du ticket 13 s'il est validé, sinon le skill d'essai du ticket 10.

- [x] « Être questionné sur ce thème » dans l'en-tête de l'écran de chaque thème 1 à 8 (pas « Hors des thèmes ») et dans l'avis ; « Reprendre la séance » si une séance est ouverte ; une séance ouverte par personne et par initiative, le bouton d'un autre thème ouvre la séance ouverte ; absent pour un lecteur et sur une initiative archivée (AO34).
- [x] Panneau latéral par-dessus l'écran du thème, « Fermer » sans perdre la séance ; depuis l'avis, ouverture sur l'écran du thème désigné (AO35).
- [x] Tours passés, « Sans réponse », tour en cours « Tour {n} sur 5 au plus », zones de réponse facultatives, « Envoyer mes réponses », attente dans la file (AO35, AO36).
- [x] Données relues à chaque tour avec les droits de l'auteur : fiche, éléments du thème en détail, résumé chiffré du reste, tâches du thème, faits calculés (AO37).
- [x] Message de chaque tour : guide (partie commune et partie du thème), données, notes de séance (vides jusqu'au ticket 19), historique, dernières réponses ; version du guide notée sur le tour (AO38, AO51).
- [x] Langue de l'auteur à chaque tour (AO39).
- [x] Un tour compte comme la demande non terminée de son auteur : refusé avec le message d'AS3 s'il en a une autre ; passe avant les avis d'orientation ; prêt, avis non lu qui ouvre le panneau (AO40).
- [x] Après le 5e tour, seul « Conclure maintenant » reste proposé (AO36).
- [x] Privée à son auteur, administrateur compris : RLS, `shared/src/roles.ts`, section de `scripts/roles/` (un autre membre et l'administrateur ne voient ni ne comptent la séance ; aucune séance dans les données d'un avis) (AO33, AO57, AO58).
- [x] Textes en français et en anglais.
- [x] Validation à la main : séance de trois tours sur l'initiative fictive, une demande en cours qui bloque un tour, vue d'un autre membre.

## Décisions de la responsable fonctionnelle (21.12.2026)

1. **Points de test** : règles communes (`shared/`), traitement de fond avec Ollama simulé, permissions (`scripts/roles/`, par l'API et par la base). Écrans et qualité des questions : à la main.
2. **Pages du thème** : référence et titre seulement, sans leur contenu.
3. **Lancement avec une demande non terminée ailleurs** : refusé avec le message habituel (AS3), aucune séance créée.
4. **Longueur d'une réponse** : 2 000 caractères au plus.

Les points 2 à 4 sont reportés dans la spécification (AO37, AO34, AO36).

## Compte rendu (21.12.2026)

**Essai local** : Ollama n'est pas installé sur le PC. Un remplaçant a rejoué des questions toutes prêtes. Une séance de Bruno (contributeur) sur DEMOSIN, thème 3, est allée jusqu'au 5e tour : attente, réponse, « Sans réponse », fermeture avec une saisie non envoyée (alerte habituelle), « Reprendre la séance », avis non lu qui ouvre le panneau, bouton d'un autre thème qui ouvre la séance ouverte, bouton dans l'avis, rien sur « Hors des thèmes ». Le message reçu au 2e tour suit AO37 et AO38. Vu en anglais ; le 5e tour aussi en français.

**Non vérifié** : les questions du vrai modèle à travers ACTA, l'affichage sur écran étroit.

**Contrôles** : tests `shared`, `api` et `web`, types et lint réussis ; permissions réussies avec et sans `OLLAMA_URL` (sans elle, les routes de la séance n'existent pas, AO4).

**File** : demandes et tours passent dans l'ordre d'arrivée, dans le même parallélisme. Si Hermes ne répond pas, les tours passent quand même, et l'inverse pour Ollama.

**En attendant les tickets suivants**
- « Conclure maintenant » est visible mais inactif, et l'assistant ne conclut pas de lui-même (19). Au 5e tour, la zone de réponse reste mais rien ne l'envoie : une saisie y est perdue en quittant, sans alerte.
- Un tour échoué affiche sa raison, sans « Renvoyer » ; une séance ne s'abandonne ni ne s'efface (20). Une séance au 5e tour, ou dont un tour a échoué, reste donc bloquée jusque-là : ne pas déployer le ticket 18 seul.
- À prévoir au ticket 20 : si `OLLAMA_URL` est retirée alors qu'un tour attend, ce tour continue de bloquer les demandes de son auteur.
