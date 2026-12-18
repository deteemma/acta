# 21: Administration : réglages de nuit et chiffres

**What to build:** Dans l'onglet « Assistant » de l'administration, l'administrateur règle l'heure du passage de nuit, le nombre de tentatives et le délai entre deux tentatives, comme les autres Réglages d'installation ; il voit les chiffres de l'avis d'orientation et des séances, sans jamais une personne ni une initiative.

**Blocked by:** 15 — Tentatives, indisponibilité et échecs de l'avis d'orientation ; 20 — Séance : abandon, échecs, droits et effacement

**Status:** ready-for-agent

Règles : [spécification](../spec.md) AO53 à AO56, AO57 (administrateur), AO58 ; ADR-0034, points 6 et 7 ; ADR-0029 ; ADR-0025 (modèle de la fonction d'agrégats).

- [ ] Trois Réglages d'installation, visibles seulement si AO4 est rempli : heure (00:00 à 23:59), tentatives (0 à 3), délai (5 à 180 minutes) ; valeur hors bornes refusée avec les bornes ; origine affichée, « Revenir à la valeur du fichier », historique sans limite (AO53, ADR-0029).
- [ ] Modification prise en compte au passage suivant, sans redémarrage ; rien de commencé n'est touché (AO53).
- [ ] Chiffres de l'avis, 30 derniers jours et depuis le début : produits, échoués, durée moyenne ; début et fin du dernier passage de nuit, initiatives traitées (AO54).
- [ ] Chiffres des guides, par guide, version et thème : séances ouvertes, abandonnées, conclues ; tours en moyenne ; conclusions demandées ou décidées ; propositions retenues, écartées, en attente, par sorte (AO55).
- [ ] Fonction `SECURITY DEFINER` qui commence par `require_admin()` et ne livre que des agrégats ; synthèse dans `@app/shared` ; une séance effacée n'y compte plus (AO56, ADR-0034).
- [ ] Section de `scripts/roles/` : seul l'administrateur obtient les chiffres, sans auteur ni initiative ; il ne lit aucun avis, séance ni note (AO58).
- [ ] Textes en français et en anglais (AO59).
- [ ] Validation à la main : heure modifiée puis retour à la valeur du fichier, chiffres après un passage et une séance.
