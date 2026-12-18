# 15: Tentatives, indisponibilité et échecs de l'avis d'orientation

**What to build:** Un avis d'orientation qui échoue est relancé selon le nombre de tentatives et le délai entre deux tentatives lus dans le fichier ; à 0 tentative, aucun avis n'est produit. Ollama injoignable, plafond de données et délai maximal sont traités comme pour les demandes.

**Blocked by:** 14 — L'avis d'orientation de bout en bout

**Status:** ready-for-agent

Règles : [spécification](../spec.md) AO5, AO6, AO10, AO19 (mention « nuit prochaine » selon les tentatives), AO53 (variables du fichier ; l'écran d'administration arrive au ticket 21).

- [ ] `ORIENTATION_ATTEMPTS` (1 par défaut, de 0 à 3) et `ORIENTATION_RETRY_DELAY_MINUTES` (30 par défaut, de 5 à 180) lus dans le fichier ; absente, vide ou hors bornes : valeur de départ (AO53).
- [ ] Au-delà de 1 tentative : relance après le délai, derrière les demandes des BA ; toutes échouées : précédent avis gardé, initiative reprise la nuit suivante (AO10).
- [ ] 0 tentative : aucun avis lancé ; avis existants affichés ; « Un nouvel avis sera préparé la nuit prochaine. » n'apparaît plus (AO10, AO19).
- [ ] Ollama injoignable avant l'envoi : l'avis reste en file sans consommer de tentative ; coupure après l'envoi : « assistant indisponible », tentative échouée ; réponse vide ou inexploitable : « l'assistant n'a pas pu répondre » (AO5).
- [ ] Plafond « Taille maximale des données lues » et « Délai maximal, réponse rapide » d'AS32, pris au début du traitement : « données trop volumineuses », « délai dépassé » (AO6).
- [ ] Un passage commencé, un avis en cours et ses relances déjà prévues gardent les valeurs du début (AO53).
- [ ] Tests de `shared/` sur le calcul des relances et des bornes.
- [ ] Validation à la main : Ollama arrêté pendant un passage, 2 tentatives, 0 tentative.
