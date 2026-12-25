# 21: Administration : réglages de nuit et chiffres

**What to build:** Dans l'onglet « Assistant » de l'administration, l'administrateur règle l'heure du passage de nuit, le nombre de tentatives et le délai entre deux tentatives, comme les autres Réglages d'installation ; il voit les chiffres de l'avis d'orientation et des séances, sans jamais une personne ni une initiative.

**Blocked by:** 15 — Tentatives, indisponibilité et échecs de l'avis d'orientation ; 20 — Séance : abandon, échecs, droits et effacement

**Status:** done (validé par la responsable fonctionnelle le 25.12.2026, sur acta.localhost)

Règles : [spécification](../spec.md) AO53 à AO56, AO57 (administrateur), AO58 ; ADR-0034, points 6 et 7 ; ADR-0029 ; ADR-0025 (modèle de la fonction d'agrégats).

- [x] Trois Réglages d'installation, visibles seulement si AO4 est rempli : heure (00:00 à 23:59), tentatives (0 à 3), délai (5 à 180 minutes) ; valeur hors bornes refusée avec les bornes ; origine affichée, « Revenir à la valeur du fichier », historique sans limite (AO53, ADR-0029).
- [x] Modification prise en compte au passage suivant, sans redémarrage ; rien de commencé n'est touché (AO53).
- [x] Chiffres de l'avis, 30 derniers jours et depuis le début : produits, échoués, durée moyenne ; début et fin du dernier passage de nuit, initiatives traitées (AO54).
- [x] Chiffres des guides, par guide, version et thème : séances ouvertes, abandonnées, conclues ; tours en moyenne ; conclusions demandées ou décidées ; propositions retenues, écartées, en attente, par sorte (AO55).
- [x] Fonction `SECURITY DEFINER` qui commence par `require_admin()` et ne livre que des agrégats ; synthèse dans `@app/shared` ; une séance effacée n'y compte plus (AO56, ADR-0034).
- [x] Section de `scripts/roles/` : seul l'administrateur obtient les chiffres, sans auteur ni initiative ; il ne lit aucun avis, séance ni note (AO58).
- [x] Textes en français et en anglais (AO59).
- [x] Validation à la main : heure modifiée puis retour à la valeur du fichier, chiffres après un passage et une séance.

## Compte rendu (25.12.2026)

**Décisions de la responsable fonctionnelle, le 25.12.2026** (reportées dans la spécification : AO54, AO55)
- Une séance compte sous la version du guide de son dernier tour ou de sa conclusion, « version non connue » s'il n'y en a pas (précisé ci-dessous).
- Le nombre moyen de tours porte sur les séances conclues, sans les tours échoués ni la conclusion.
- « En attente » ne compte que les propositions d'un avis ou d'une conclusion encore conservés ; retenues et écartées restent cumulées.
- Le dernier passage est « en cours » jusqu'à la fin de son dernier avis : « traitées X sur Y ».

**Essai local**, Administration › Assistant : valeur hors bornes refusée avec ses bornes, heure modifiée puis retour à la valeur du fichier, historique, chiffres des données d'essai, français et anglais. Aucun nouveau passage ni aucune nouvelle séance n'ont été lancés pour cet essai.

**Contrôles** : tests `shared`, `api` et `web`, types et lint réussis ; permissions réussies avec et sans `OLLAMA_URL` (section 48).

**Corrigé en chemin, pour tous les Réglages d'installation** (onglet « Connexions » compris) : le message « Réglage enregistré » ou « Valeur du fichier rétablie » ne s'affichait jamais ; un refus restait affiché après correction de la valeur.

**Revue, corrigé** : condition d'affichage des trois réglages précisée dans `INSTALL.md` et `.env.example` (assistant installé et `OLLAMA_URL`) ; thème ajouté au glossaire et aux types de la base ; refus de retour au fichier déclarés dans `@app/shared`.

**Deux points issus de la revue, tranchés par la responsable fonctionnelle le 25.12.2026** (migration 0068, reportés dans la spécification : AO54, AO55)
- Un avis en retard d'un passage précédent (Ollama arrêté une journée, par exemple) reste compté dans son passage d'origine ; une ligne « Avis encore en attente » compte les avis pas encore terminés, de tous les passages.
- Une séance compte sous la version de son dernier tour abouti ou de sa conclusion ; un tour échoué ou annulé ne compte pas.

**Points d'interprétation, confirmés par la responsable fonctionnelle le 25.12.2026** (reportés dans la spécification : AO53 à AO55)
- La durée moyenne d'un avis porte sur les avis produits, de la lecture de l'initiative à la fin.
- Les 30 derniers jours se comptent depuis la mise en file de l'avis.
- « Encore ouvertes » compte les séances ouvertes en ce moment, pas toutes celles qui l'ont été.
- Un seul passage par jour : une nouvelle heure vaut pour le lendemain si celui du jour a eu lieu ; sinon, une heure déjà passée le lance aussitôt.
- Une proposition retenue ou écartée avant cette version, dont l'avis a déjà été remplacé, n'entre pas dans les chiffres : son thème n'avait pas été gardé.
